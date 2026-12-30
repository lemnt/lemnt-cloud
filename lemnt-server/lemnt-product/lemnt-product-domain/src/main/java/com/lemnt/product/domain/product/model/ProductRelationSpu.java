package com.lemnt.product.domain.product.model;

import java.math.BigDecimal;

/** 收藏/足迹关联商品的最小投影，不加载完整 SPU、成本或 SKU 列表。 */
public record ProductRelationSpu(Long id, String name, String image, BigDecimal price) {}
