package com.lemnt.order.application.order.dto;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 商品销售统计输出。
 *
 * @param spuCount 产生销售的SPU去重数
 * @param skuCount 产生销售的SKU去重数
 * @param saleQuantity 已售件数
 * @param saleAmount 已售实付金额，元
 * @param refundQuantity 已退货件数
 * @param refundAmount 已完成退款金额，元
 * @param orderCount 涉及订单去重数
 */
public record ProductSalesStatisticsDTO(
        long spuCount,
        long skuCount,
        long saleQuantity,
        BigDecimal saleAmount,
        long refundQuantity,
        BigDecimal refundAmount,
        long orderCount)
        implements Serializable {

    /**
     * 按日销售行。
     *
     * @param day 订单创建自然日
     * @param orderCount 当日涉及订单数
     * @param saleQuantity 当日已售件数
     * @param saleAmount 当日已售实付金额，元
     * @param refundQuantity 当日订单行的已退货件数合计
     */
    public record Day(
            LocalDate day,
            long orderCount,
            long saleQuantity,
            BigDecimal saleAmount,
            long refundQuantity)
            implements Serializable {}

    /**
     * 销售排行行。
     *
     * @param spuId SPU编号
     * @param spuName 下单时SPU名称快照
     * @param saleQuantity 已售件数
     * @param saleAmount 已售实付金额，元
     * @param orderCount 涉及订单数
     */
    public record Rank(
            Long spuId, String spuName, long saleQuantity, BigDecimal saleAmount, long orderCount)
            implements Serializable {}
}
