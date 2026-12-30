-- 仅营销库；先核对基线、备份，若同名表已存在请核对 SHOW CREATE TABLE，勿覆盖。
-- 新建空流水；不扫描旧订单补发、不改既有持券和模板计数。
-- 预检应只有一行且为唯一索引：non_unique=0，列依次为 source_order_no,template_id,member_id,gift_sequence。
-- 缺失或不一致先停下，按实际历史基线升级；不要凭当前活动配置回填旧券。
SELECT index_name, non_unique, GROUP_CONCAT(column_name ORDER BY seq_in_index) AS key_columns
FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='promotion_coupon'
  AND index_name='uk_mall_coupon_gift' GROUP BY index_name,non_unique;
CREATE TABLE promotion_gift_receipt (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    order_no VARCHAR(40) NOT NULL, member_id BIGINT NOT NULL, template_id BIGINT NOT NULL,
    gift_sequence INT NOT NULL, refund_scope VARCHAR(8) NOT NULL DEFAULT 'NONE',
    state VARCHAR(12) NOT NULL DEFAULT 'PENDING', reason VARCHAR(32) NULL, coupon_id BIGINT NULL,
    attempts INT NOT NULL DEFAULT 0, next_attempt_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    decision VARCHAR(8) NULL, decision_operator BIGINT NULL, decision_note VARCHAR(240) NULL,
    historical_operator BIGINT NULL COMMENT '登记来源：空=付款时、0=旧回调、正数=后台核对人',
    operator_id BIGINT NULL, create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    update_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_gift_obligation(order_no,template_id,member_id,gift_sequence),
    KEY idx_gift_work(state,next_attempt_at,id),
    CONSTRAINT chk_gift_decision CHECK((decision IS NULL AND decision_operator IS NULL AND decision_note IS NULL)
        OR (decision IS NOT NULL AND decision IN ('KEEP','WAIVE') AND decision_operator IS NOT NULL AND decision_note IS NOT NULL)),
    CONSTRAINT chk_gift_ordinal CHECK(gift_sequence BETWEEN 1 AND 100),
    CONSTRAINT chk_gift_scope CHECK(refund_scope IN ('NONE','PARTIAL','FULL')),
    CONSTRAINT chk_gift_state CHECK(state IN ('PENDING','ISSUED','REVIEW','CANCELLED','REVOKED')),
    CONSTRAINT chk_gift_delivered CHECK(state NOT IN ('ISSUED','REVOKED') OR coupon_id IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '支付赠券逐张义务、签发及售后回收处理记录';
