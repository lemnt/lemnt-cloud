-- MySQL 8.0.16+，仅在对应 order 库新建；不回填旧失败团，不改资金。
CREATE TABLE order_failed_group_refund_line (
    record_id BIGINT NOT NULL, order_id BIGINT NOT NULL, order_item_id BIGINT NOT NULL,
    after_sale_no VARCHAR(40) NOT NULL, dispatch_at DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY(record_id,order_item_id), UNIQUE KEY uk_group_refund_sale(after_sale_no),
    UNIQUE KEY uk_group_refund_order_line(order_id,order_item_id),
    CONSTRAINT chk_group_refund_line_identity CHECK(record_id>0 AND order_id>0 AND order_item_id>0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '失败团售后来源，不重复保存现金或权益状态';
