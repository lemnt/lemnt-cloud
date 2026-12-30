-- 仅对已有 confirmed_payment_no、尚无下列两列及同名约束的订单库执行一次。先备份并核实 MySQL 8.0.16+。
-- 历史、零元单留 NULL；不回查近期尝试、不回填。顺序：DDL → pay 提供方 → order 消费方。
ALTER TABLE order_info
    ADD COLUMN confirmed_payment_channel VARCHAR(32) NULL COMMENT '支付主单确认的实付渠道，历史与零元单可空',
    ADD COLUMN payment_booked_at DATETIME NULL COMMENT '支付库首次成功记账时间，非渠道清算时间',
    ADD CONSTRAINT chk_order_payment_snapshot CHECK(
        (confirmed_payment_channel IS NULL OR confirmed_payment_no IS NOT NULL)
        AND (payment_booked_at IS NULL OR confirmed_payment_channel IS NOT NULL));
