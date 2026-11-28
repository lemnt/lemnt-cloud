package com.lemnt.order.domain.order.model;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 交易统计聚合结果。
 *
 * <p>口径与订单列表相互独立，统计一律以订单创建时间归期，退款按售后单完成时间归期：
 * 「已支付」包含 {@code PAID}、{@code SHIPPED}、{@code COMPLETED}、{@code REFUNDED} 四种状态，
 * 即曾支付成功的订单，退款单不从已支付口径中扣除，避免与退款金额重复扣减。
 * 金额单位为元，与 {@code order_info} 列精度一致。
 */
public final class TradeStatistics {

    private TradeStatistics() {}

    /**
     * 区间汇总。
     *
     * @param orderCount 订单数
     * @param paidOrderCount 已支付订单数
     * @param buyerCount 下单会员去重数
     * @param orderPrice 订单应付总额，即 total_amount 合计
     * @param paidPrice 已支付订单应付总额
     * @param discountPrice 商品优惠合计
     * @param deliveryPrice 实收运费合计
     * @param adjustmentPrice 改价合计，正数为加价
     * @param usePoint 使用积分合计
     * @param givePoint 赠送积分合计
     * @param refundCount 已完成退款笔数
     * @param refundPrice 已完成退款金额
     */
    public record Summary(
            long orderCount,
            long paidOrderCount,
            long buyerCount,
            BigDecimal orderPrice,
            BigDecimal paidPrice,
            BigDecimal discountPrice,
            BigDecimal deliveryPrice,
            BigDecimal adjustmentPrice,
            long usePoint,
            long givePoint,
            long refundCount,
            BigDecimal refundPrice) {}

    /**
     * 按日聚合行。
     *
     * @param day 自然日
     * @param orderCount 当日创建订单数
     * @param paidOrderCount 当日创建且已支付订单数
     * @param orderPrice 当日订单应付总额
     * @param paidPrice 当日已支付订单应付总额
     * @param refundPrice 当日完成退款金额
     */
    public record Day(
            LocalDate day,
            long orderCount,
            long paidOrderCount,
            BigDecimal orderPrice,
            BigDecimal paidPrice,
            BigDecimal refundPrice) {}
}
