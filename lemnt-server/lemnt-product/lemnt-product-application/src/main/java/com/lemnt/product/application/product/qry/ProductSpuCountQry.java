package com.lemnt.product.application.product.qry;

import java.io.Serializable;

/** 商品状态统计条件。 */
public record ProductSpuCountQry(String name, String keyword, Long categoryId, Long brandId)
        implements Serializable {}
