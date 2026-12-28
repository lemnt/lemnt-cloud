-- 在商品库执行一次，已有规格均显示，未指定默认项时商城优先选有货规格。
ALTER TABLE product_sku
    ADD COLUMN visible BOOLEAN NOT NULL DEFAULT TRUE COMMENT '商城显示规格' AFTER spu_id,
    ADD COLUMN default_selected BOOLEAN NOT NULL DEFAULT FALSE COMMENT '商品默认选中规格' AFTER visible,
    ADD CONSTRAINT chk_sku_default_visible CHECK (default_selected=FALSE OR visible=TRUE),
    ADD UNIQUE KEY uk_sku_default ((CASE WHEN default_selected=TRUE THEN spu_id END));
