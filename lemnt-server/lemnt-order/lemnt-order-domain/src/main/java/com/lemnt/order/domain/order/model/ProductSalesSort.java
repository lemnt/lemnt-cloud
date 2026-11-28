package com.lemnt.order.domain.order.model;

import com.lemnt.common.core.exception.ServiceException;

/**
 * 商品销售排行排序维度。
 *
 * <p>以枚举而非字符串传入 SQL，排序片段在 Mapper 内用白名单匹配，杜绝拼接入参导致的注入。
 */
public enum ProductSalesSort {

    /**
     * 按已售件数降序。
     */
    QUANTITY,

    /**
     * 按已售实付金额降序。
     */
    AMOUNT;

    /**
     * 解析排序维度，非法值直接拒绝。
     */
    public static ProductSalesSort from(String value) {
        if (value == null || value.isBlank()) {
            return QUANTITY;
        }
        try {
            return ProductSalesSort.valueOf(value.strip().toUpperCase());
        } catch (IllegalArgumentException exception) {
            throw new ServiceException("排行排序维度不合法", 400);
        }
    }
}
