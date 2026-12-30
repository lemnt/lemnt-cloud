-- 仅商品库 / MySQL 8。先执行两条预检；有返回即停，按真实历史人工仲裁后再升级。
-- 不删除历史、不把 user_deleted 当作物理去重；存量 deleted=1 同一对可有多条。
-- 已有等效表达式唯一索引的表应跳过对应 ALTER；DDL 逐句提交，重试前核对 SHOW CREATE TABLE。
-- 每表先独立添加虚拟列，再独立创建唯一索引，避免 MySQL 对同一 ALTER 混合动作的在线 DDL 限制。
SELECT user_id,spu_id,COUNT(*) AS duplicate_count FROM product_favorite
WHERE deleted=FALSE GROUP BY user_id,spu_id HAVING COUNT(*) > 1;
SELECT user_id,spu_id,COUNT(*) AS duplicate_count FROM product_browse_history
WHERE deleted=FALSE GROUP BY user_id,spu_id HAVING COUNT(*) > 1;

ALTER TABLE product_favorite ADD COLUMN active_spu_id BIGINT GENERATED ALWAYS AS (CASE WHEN deleted=FALSE THEN spu_id END) VIRTUAL,
    ALGORITHM=INPLACE, LOCK=NONE;
ALTER TABLE product_favorite ADD UNIQUE KEY uk_favorite_active_member_spu (user_id, active_spu_id),
    ALGORITHM=INPLACE, LOCK=NONE;

ALTER TABLE product_browse_history ADD COLUMN active_spu_id BIGINT GENERATED ALWAYS AS (CASE WHEN deleted=FALSE THEN spu_id END) VIRTUAL,
    ALGORITHM=INPLACE, LOCK=NONE;
ALTER TABLE product_browse_history ADD UNIQUE KEY uk_history_active_member_spu (user_id, active_spu_id),
    ALGORITHM=INPLACE, LOCK=NONE;
