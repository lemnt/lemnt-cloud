-- 商品库执行：先备份，再升级商品服务；不要执行初始化文件。
-- 人工库存调整台账；独立于订单预占，成功/拒绝结果均可重放。
CREATE TABLE IF NOT EXISTS product_stock_adjustment (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键编号',
    request_no VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '原请求编号',
    spu_id BIGINT NOT NULL COMMENT '商品SPU编号',
    sku_id BIGINT NOT NULL COMMENT '商品SKU编号',
    operator_id BIGINT NOT NULL COMMENT '管理员编号',
    expected_stock INT NOT NULL COMMENT '预览时可用库存',
    delta INT NOT NULL COMMENT '增减件数',
    reason VARCHAR(200) NOT NULL COMMENT '调整原因',
    applied BOOLEAN NOT NULL COMMENT '调整成功为1，业务拒绝为0',
    resulting_stock INT NULL COMMENT '当次处理后的可用库存',
    message VARCHAR(200) NOT NULL COMMENT '处理结果',
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '处理时间',
    UNIQUE KEY uk_product_stock_adjustment_request(request_no, sku_id),
    KEY idx_product_stock_adjustment_sku(sku_id, id),
    CONSTRAINT chk_product_stock_adjustment_delta CHECK(delta <> 0),
    CONSTRAINT chk_product_stock_adjustment_stock CHECK(expected_stock >= 0 AND resulting_stock >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='人工可用库存调整幂等台账';

-- 已有库检查索引不存在后只执行一次，索引供独立库存调整的预占件数核对。
ALTER TABLE product_stock_reservation
    ADD KEY idx_product_reservation_sku_status(product_id, status);
