-- 停止旧商品服务的写入，备份并在商品库执行一次；新后台与商品服务同步升级。
ALTER TABLE product_spu ADD COLUMN edit_version BIGINT NOT NULL DEFAULT 0 COMMENT '商品编辑版本，经营变更递增';
