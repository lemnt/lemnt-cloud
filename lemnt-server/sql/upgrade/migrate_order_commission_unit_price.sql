-- 在已有 order_brokerage_line 的订单库执行一次，旧行保留 NULL。
ALTER TABLE order_brokerage_line ADD COLUMN commission_unit_price DECIMAL(19,2) NULL COMMENT '建单计佣单价，元；历史行为空' AFTER order_id;
