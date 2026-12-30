-- MySQL 8.0.16+，仅会员库；先备份并评估大表加索引的锁/磁盘开销。一次性升级，勿使用 --force。
-- 执行前分别检查 SHOW CREATE TABLE member_address / member_benefit_action；已有同等定义则跳过对应语句。
-- 两项预检均应为空。异常请人工核对默认地址；本脚本绝不代选、更新或删除，库约束会拒绝脏数据。
SELECT user_id, COUNT(*) AS default_count FROM member_address
WHERE default_status = 1 GROUP BY user_id HAVING COUNT(*) > 1;
SELECT id, user_id FROM member_address WHERE default_status NOT IN (0, 1);
-- 可有零个默认、任意多非默认；唯一约束仅限制同一会员至多一个默认项。
ALTER TABLE member_address
    ADD CONSTRAINT chk_member_address_default CHECK(default_status IN (0,1)),
    ADD UNIQUE KEY uk_member_address_one_default ((CASE WHEN default_status = 1 THEN user_id ELSE NULL END));
-- 订单进度探针、未付关单校验以业务号+动作查询，不改历史回执或唯一业务键。
ALTER TABLE member_benefit_action ADD INDEX idx_member_benefit_probe(biz_key,action), ALGORITHM=INPLACE, LOCK=NONE;
