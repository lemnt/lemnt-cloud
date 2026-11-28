package com.lemnt.order.domain.order.model;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 商品销售统计聚合结果。
 *
 * <p>销售事实取自 {@code order_item}（含 spu/sku 快照列，本库无独立商品快照表），口径为
 * 订单已支付（{@code PAID}、{@code SHIPPED}、{@code COMPLETED}、{@code REFUNDED}），按订单创建时间归期。
 * 销售额用 {@code pay_amount} 即实付分摊金额，不是 {@code line_amount} 原价小计；
 * 退货件数取 {@code refunded_quantity} 实时值，退货金额按售后完成时间单独统计，
 * 因此「销售额 − 退货金额」不等于净销售，仅各自表达含义，避免重复扣减。
 * 金额单位为元。
 */
public final class ProductSalesStatistics {

    private ProductSalesStatistics() {}

    /**
     * 区间商品销售概览。
     *
     * @param spuCount 产生销售的SPU去重数
     * @param skuCount 产生销售的SKU去重数
     * @param saleQuantity 已售件数
     * @param saleAmount 已售实付金额，元
     * @param refundQuantity 已退货件数
     * @param refundAmount 已完成退款金额，元
     * @param orderCount 涉及订单去重数
     */
    public record Summary(
            long spuCount,
            long skuCount,
            long saleQuantity,
            BigDecimal saleAmount,
            long refundQuantity,
            BigDecimal refundAmount,
            long orderCount) {}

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
            long refundQuantity) {}

    /**
     * 商品销售排行行。
     *
     * @param spuId SPU编号
     * @param spuName 下单时SPU名称快照
     * @param saleQuantity 已售件数
     * @param saleAmount 已售实付金额，元
     * @param orderCount 涉及订单数
     */
    public record Rank(
            Long spuId,
            String spuName,
            long saleQuantity,
            BigDecimal saleAmount,
            long orderCount) {}
}
