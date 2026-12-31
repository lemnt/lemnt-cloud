-- 仅在升级既有 promotion 数据库时执行一次；新库用最新初始化 SQL。
-- 预检：应当没有 request_id 和 uk_kefu_message_receipt；若已有同名项先 SHOW CREATE TABLE 核对，不盲目重复。
SELECT COLUMN_NAME,COLUMN_TYPE,COLLATION_NAME,IS_NULLABLE FROM information_schema.COLUMNS
 WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='promotion_kefu_message' AND COLUMN_NAME='request_id';
SELECT INDEX_NAME,SEQ_IN_INDEX,COLUMN_NAME FROM information_schema.STATISTICS
 WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='promotion_kefu_message' AND INDEX_NAME='uk_kefu_message_receipt';
-- 备份、评估大表的索引构建与元数据锁；不回填旧消息，不凭正文推断重复。
ALTER TABLE promotion_kefu_message
 ADD COLUMN request_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL COMMENT '发送动作编号，NULL为无幂等承诺的旧消息',
 ADD UNIQUE KEY uk_kefu_message_receipt(conversation_id,sender_type,sender_id,request_id);
