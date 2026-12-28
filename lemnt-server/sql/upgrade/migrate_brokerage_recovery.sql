-- 已有库执行一次，历史账户默认无欠款。仅为空的提现方式列表启用钱包。
ALTER TABLE lemnt_order.order_brokerage_user
    ADD COLUMN recovery_price DECIMAL(19,2) NOT NULL DEFAULT 0 COMMENT '待追缴佣金余额，单位元' AFTER frozen_price,
    ADD CONSTRAINT chk_brokerage_recovery CHECK(recovery_price>=0 AND (recovery_price=0 OR brokerage_price=0));

UPDATE lemnt_system.sys_config
SET config_value=JSON_SET(config_value,'$.brokerageWithdrawTypes',JSON_ARRAY(1))
WHERE config_key='trade.config'
  AND JSON_EXTRACT(config_value,'$.brokerageWithdrawTypes')=JSON_ARRAY();
