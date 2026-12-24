-- 已有支付库执行一次，按业务订单号游标归组成功退款汇总。
-- 新库建表已包含此索引；执行前确认目标库未创建同名索引。
ALTER TABLE pay_payment_refund
    ADD KEY idx_payment_refund_status_order (status, order_no);
