-- 仅营销库；MySQL 8/InnoDB。先确认表结构/同名索引，再运行一次。
-- 若下列查询非空：停止上线，由运营逐条核实；禁止自动关停活动或删除记录。
SELECT spu_id, COUNT(*) AS enabled_count FROM promotion_bargain_activity
WHERE status=0 GROUP BY spu_id HAVING COUNT(*)>1;
-- 即便并发生成冲突，单条原子 DDL 也会失败而不改变业务行；关闭记录映射 NULL，不限数量。
ALTER TABLE promotion_bargain_activity
  ADD COLUMN active_spu_id BIGINT GENERATED ALWAYS AS (CASE WHEN status=0 THEN spu_id ELSE NULL END) VIRTUAL,
  ADD UNIQUE KEY uk_bargain_active_spu(active_spu_id);
