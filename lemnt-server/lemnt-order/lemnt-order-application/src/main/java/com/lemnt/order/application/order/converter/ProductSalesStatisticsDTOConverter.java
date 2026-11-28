package com.lemnt.order.application.order.converter;

import com.lemnt.order.application.order.dto.ProductSalesStatisticsDTO;
import com.lemnt.order.domain.order.model.ProductSalesStatistics;

/**
 * 商品销售统计领域聚合到应用输出的转换。
 */
public final class ProductSalesStatisticsDTOConverter {

    private ProductSalesStatisticsDTOConverter() {}

    /**
     * 概览转换。
     */
    public static ProductSalesStatisticsDTO toDto(ProductSalesStatistics.Summary value) {
        return new ProductSalesStatisticsDTO(
                value.spuCount(),
                value.skuCount(),
                value.saleQuantity(),
                value.saleAmount(),
                value.refundQuantity(),
                value.refundAmount(),
                value.orderCount());
    }

    /**
     * 按日行转换。
     */
    public static ProductSalesStatisticsDTO.Day toDay(ProductSalesStatistics.Day value) {
        return new ProductSalesStatisticsDTO.Day(
                value.day(),
                value.orderCount(),
                value.saleQuantity(),
                value.saleAmount(),
                value.refundQuantity());
    }

    /**
     * 排行行转换。
     */
    public static ProductSalesStatisticsDTO.Rank toRank(ProductSalesStatistics.Rank value) {
        return new ProductSalesStatisticsDTO.Rank(
                value.spuId(),
                value.spuName(),
                value.saleQuantity(),
                value.saleAmount(),
                value.orderCount());
    }
}
