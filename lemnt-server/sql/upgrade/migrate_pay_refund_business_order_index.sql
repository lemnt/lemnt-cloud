-- 已有支付库按原业务单查退款：不带状态仍可按订单号定位。
-- 先检查 SHOW INDEX FROM pay_payment_refund；已有同等前缀索引无需重复建设。
ALTER TABLE pay_payment_refund
    ADD INDEX idx_payment_refund_order_created(order_no,create_time),
    ALGORITHM=INPLACE, LOCK=NONE;
