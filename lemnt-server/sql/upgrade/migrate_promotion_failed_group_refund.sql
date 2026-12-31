-- MySQL 8.0.16+，仅在对应 promotion 库新建；不回填旧失败团，不改资金。
CREATE TABLE promotion_failed_group_refund_task (
    record_id BIGINT NOT NULL PRIMARY KEY,
    head_id BIGINT NOT NULL, activity_id BIGINT NOT NULL, member_id BIGINT NOT NULL, order_id BIGINT NOT NULL,
    state VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    lease_token CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    next_attempt_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    failure_count INT NOT NULL DEFAULT 0, last_result VARCHAR(48) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE KEY uk_failed_group_original_order (order_id),
    KEY idx_failed_group_due (state,next_attempt_at,record_id),
    CONSTRAINT chk_failed_group_identity CHECK (record_id>0 AND head_id>0 AND activity_id>0 AND member_id>0 AND order_id>0),
    CONSTRAINT chk_failed_group_phase CHECK (state IN ('PENDING','LEASED','WAITING','REVIEW','DONE') AND failure_count>=0 AND ((state='LEASED')=(lease_token IS NOT NULL)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '真实拼团过期失败后的售后意向及投递回执';
