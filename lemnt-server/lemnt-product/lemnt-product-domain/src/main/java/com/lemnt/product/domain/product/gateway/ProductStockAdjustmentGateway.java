package com.lemnt.product.domain.product.gateway;

import com.lemnt.product.domain.product.model.ProductStockAdjustment;

/** 人工库存调整结果在SKU锁保护下读写，与库存修改同事务。 */
public interface ProductStockAdjustmentGateway {
    ProductStockAdjustment lock(String requestNo, Long skuId);

    void insert(ProductStockAdjustment value);
}
