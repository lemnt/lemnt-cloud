-- 同一 MySQL 实例的只读核对。异步跨服务写入留出 10 分钟，差异只输出业务编号。
SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;
START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY;
SET @cutoff = NOW() - INTERVAL 10 MINUTE;
SELECT 'wallet_balance' AS issue, CAST(w.id AS CHAR) AS reference_no
FROM lemnt_pay.pay_wallet w
LEFT JOIN (SELECT wallet_id, SUM(amount) AS total FROM lemnt_pay.pay_wallet_transaction GROUP BY wallet_id) t
ON t.wallet_id=w.id WHERE w.balance+w.freeze_price<>COALESCE(t.total,0)
UNION ALL
SELECT 'commission_balance', u.id FROM lemnt_order.order_brokerage_user u
LEFT JOIN (SELECT user_id,SUM(price) AS total FROM lemnt_order.order_brokerage_record
           WHERE status<>2 GROUP BY user_id) r ON r.user_id=u.id
WHERE u.brokerage_price+u.frozen_price-u.recovery_price<>COALESCE(r.total,0)
UNION ALL
SELECT 'commission_overdue', id FROM lemnt_order.order_brokerage_record
WHERE status=0 AND (settle_failures>0 OR unfreeze_time<@cutoff)
UNION ALL
SELECT 'withdraw_debit', b.id FROM lemnt_order.order_brokerage_withdraw b
LEFT JOIN lemnt_order.order_brokerage_record r
ON r.user_id=b.user_id AND r.biz_id=CAST(b.id AS CHAR) AND r.biz_type=2
LEFT JOIN lemnt_order.order_brokerage_record c
ON c.user_id=b.user_id AND c.biz_id=CAST(b.id AS CHAR) AND c.biz_type=3
WHERE r.id IS NULL OR r.price<>-b.price OR (b.status IN (20,21) AND (c.id IS NULL OR c.price<>b.price))
   OR (b.status NOT IN (20,21) AND c.id IS NOT NULL)
UNION ALL
SELECT 'wallet_payout', b.id FROM lemnt_order.order_brokerage_withdraw b
LEFT JOIN lemnt_pay.pay_wallet w ON w.member_id=b.user_id
LEFT JOIN lemnt_pay.pay_wallet_transaction t
ON t.wallet_id=w.id AND t.biz_type='BROKERAGE_WITHDRAW' AND t.biz_no=CONCAT('BW',b.id)
WHERE b.type=1 AND ((b.status=11 AND (t.id IS NULL OR t.amount<>b.price-b.fee_price))
   OR (b.status=10 AND COALESCE(b.audit_time,b.create_time)<@cutoff) OR (b.status IN (0,20,21) AND t.id IS NOT NULL))
UNION ALL
SELECT 'order_payment', o.order_no FROM lemnt_order.order_info o
LEFT JOIN lemnt_pay.pay_payment p ON p.order_no=o.order_no AND p.status='SUCCESS'
WHERE o.status IN ('PAID','SHIPPED','COMPLETED','REFUNDED') AND o.total_amount>0
  AND (p.id IS NULL OR p.amount<>o.total_amount OR p.member_id<>o.member_id
       OR p.payment_no<>o.confirmed_payment_no)
UNION ALL
SELECT 'payment_unconfirmed', p.payment_no FROM lemnt_pay.pay_payment p
JOIN lemnt_order.order_info o ON o.order_no=p.order_no
WHERE p.status='SUCCESS' AND p.update_time<@cutoff AND o.status IN ('CLOSED','PENDING_PAYMENT','RESERVING')
UNION ALL
SELECT 'wallet_payment', p.payment_no FROM lemnt_pay.pay_payment p
LEFT JOIN lemnt_pay.pay_wallet w ON w.member_id=p.member_id
LEFT JOIN lemnt_pay.pay_wallet_transaction t ON t.wallet_id=w.id AND t.biz_type='PAYMENT' AND t.biz_no=p.payment_no
WHERE p.channel='WALLET' AND p.status='SUCCESS' AND (t.id IS NULL OR t.amount<>-p.amount)
UNION ALL
SELECT 'after_sale_refund', a.refund_no FROM lemnt_order.order_after_sale a
LEFT JOIN lemnt_pay.pay_payment_refund r ON r.after_sale_no=a.refund_no AND r.superseded_by IS NULL
WHERE (a.status='REFUNDED' AND a.amount>0 AND (r.refund_no IS NULL OR r.status<>'SUCCESS'
    OR r.amount<>a.amount OR r.order_no<>a.order_no OR r.payment_no<>a.payment_no))
    OR (r.status='SUCCESS' AND a.status<>'REFUNDED' AND r.update_time<@cutoff)
    OR (a.status='REFUNDING' AND a.update_time<@cutoff)
UNION ALL
SELECT 'wallet_refund', r.refund_no FROM lemnt_pay.pay_payment_refund r
LEFT JOIN lemnt_pay.pay_payment p ON p.payment_no=r.payment_no
LEFT JOIN lemnt_pay.pay_wallet w ON w.member_id=p.member_id
LEFT JOIN lemnt_pay.pay_wallet_transaction t ON t.wallet_id=w.id AND t.biz_type='PAYMENT_REFUND' AND t.biz_no=r.refund_no
WHERE r.channel='WALLET' AND r.status='SUCCESS' AND (t.id IS NULL OR t.amount<>r.amount)
UNION ALL
SELECT 'refund_amount', p.payment_no FROM lemnt_pay.pay_payment p
JOIN lemnt_pay.pay_payment_refund r ON r.payment_no=p.payment_no AND r.status='SUCCESS'
GROUP BY p.payment_no,p.amount,p.status HAVING SUM(r.amount)>p.amount OR p.status<>'SUCCESS'
UNION ALL
-- 仅核对已有下单扣减台账的订单，历史导入单没有原始库存流水。
SELECT 'refund_stock', a.refund_no FROM lemnt_order.order_after_sale a
JOIN lemnt_order.order_item i ON i.id=a.order_item_id
JOIN lemnt_product.product_stock_reservation s ON s.reservation_no=a.order_no AND s.product_id=i.sku_id
LEFT JOIN lemnt_product.product_stock_reservation r ON r.reservation_no=a.refund_no AND r.product_id=i.sku_id
WHERE a.status='REFUNDED' AND a.refund_time<@cutoff AND a.deleted=0
  AND (r.id IS NULL OR NOT (r.source_no <=> a.order_no) OR r.quantity<>a.quantity
       OR r.status<>IF(a.restock,'RETURNED','SALES_REVERSED'))
UNION ALL
SELECT 'refund_review', refund_no FROM lemnt_pay.pay_payment_refund
WHERE (status='FAILED' AND superseded_by IS NULL) OR (status='WAITING' AND create_time<@cutoff)
UNION ALL
SELECT 'payment_expired', payment_no FROM lemnt_pay.pay_payment
WHERE status='WAITING' AND expires_at_epoch_second<UNIX_TIMESTAMP(@cutoff)
UNION ALL
SELECT 'payment_review', order_no FROM lemnt_pay.pay_payment_order WHERE status='RECONCILE_REQUIRED'
UNION ALL
SELECT 'notify_exhausted', id FROM lemnt_pay.pay_notify_task WHERE status='FAILED' AND notify_times>=max_notify_times
UNION ALL
SELECT 'notify_overdue', id FROM lemnt_pay.pay_notify_task WHERE status IN ('PENDING','FAILED') AND notify_times<max_notify_times AND next_notify_time<@cutoff;
COMMIT;
