package com.lemnt.order.application.order.dto;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 交易统计输出。
 *
 * @param orderCount 订单数
 * @param paidOrderCount 已支付订单数
 * @param buyerCount 下单会员去重数
 * @param orderPrice 订单应付总额，元
 * @param paidPrice 已支付订单应付总额，元
 * @param discountPrice 商品优惠合计，元
 * @param deliveryPrice 实收运费合计，元
 * @param adjustmentPrice 改价合计，元
 * @param usePoint 使用积分合计
 * @param givePoint 赠送积分合计
 * @param refundCount 已完成退款笔数
 * @param refundPrice 已完成退款金额，元
 */
public record TradeSummaryDTO(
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
        BigDecimal refundPrice)
        implements Serializable {

    /**
     * 按日统计行。
     *
     * @param day 自然日
     * @param orderCount 当日创建订单数
     * @param paidOrderCount 当日创建且已支付订单数
     * @param orderPrice 当日订单应付总额，元
     * @param paidPrice 当日已支付订单应付总额，元
     * @param refundPrice 当日完成退款金额，元
     */
    public record Day(
            LocalDate day,
            long orderCount,
            long paidOrderCount,
            BigDecimal orderPrice,
            BigDecimal paidPrice,
            BigDecimal refundPrice)
            implements Serializable {}

    /**
     * 本期与上期对比。
     *
     * @param current 本期汇总
     * @param previous 上期汇总，期长与本期相同
     * @param orderCountGrowth 订单数环比增长率，百分比刻度，上期为0时为空
     * @param paidPriceGrowth 已支付金额环比增长率，百分比刻度，上期为0时为空
     */
    public record Comparison(
            TradeSummaryDTO current,
            TradeSummaryDTO previous,
            Long orderCountGrowth,
            Long paidPriceGrowth)
            implements Serializable {}
}
