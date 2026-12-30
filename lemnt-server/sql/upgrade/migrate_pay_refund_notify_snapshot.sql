-- 已上线单商城支付（72da09e 起）的存量库使用本脚本一次。
-- 尚未进行单商城迁移的旧库请使用 migrate_single_store_payment.sql，二者不能重复执行。
-- 不回填不确定的历史目标：旧单首次退款仍按旧版本规则使用当前渠道配置。
ALTER TABLE pay_payment
    ADD COLUMN refund_notify_url VARCHAR(255) NULL COMMENT '下单时冻结的业务退款通知地址',
    ADD COLUMN refund_notify_snapshot BOOLEAN NOT NULL DEFAULT FALSE COMMENT '是否已明确冻结退款通知地址，含明确无地址';
