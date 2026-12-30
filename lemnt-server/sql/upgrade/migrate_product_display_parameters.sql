-- 仅用于升级尚无 display_parameters 字段的现有 lemnt_product 库；先备份并确认表结构。
-- 历史商品没有录入参数，保留 NULL，不填示例值。先升级数据库、商品服务，再发布管理端和小程序。
ALTER TABLE product_spu
    ADD COLUMN display_parameters JSON NULL COMMENT '有序商品展示参数，不参与 SKU 组合';
