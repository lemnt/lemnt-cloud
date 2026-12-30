-- 存量单商城支付已完成迁移后，停写并备份，只在 lemnt_pay 执行一次。
-- 原失败退款历史、渠道号及通知地址不删除、不覆盖；唯一性限定为未被接替的尝试。
ALTER TABLE pay_payment_refund
    ADD COLUMN superseded_by VARCHAR(40) NULL COMMENT '原终败退款由该新退款号接替',
    DROP INDEX uk_payment_refund_after_sale,
    ADD UNIQUE KEY uk_payment_refund_after_sale_active ((IF(superseded_by IS NULL,after_sale_no,NULL))),
    ADD KEY idx_payment_refund_after_sale(after_sale_no),
    ADD CONSTRAINT chk_payment_refund_superseded CHECK(superseded_by IS NULL OR (status='FAILED' AND superseded_by<>refund_no));
