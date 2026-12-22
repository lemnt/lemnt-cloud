package com.lemnt.order.adapter.admin.statistics.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;
import java.util.List;

/**
 * 交易统计汇总响应。
 *
 * <p>金额一律以字符串输出，单位为元，避免前端数值精度丢失，与支付趋势接口一致。
 */
@Schema(description = "交易统计汇总")
public record TradeStatisticsRes(
        @Schema(description = "订单数") long orderCount,
        @Schema(description = "已支付订单数，含后来已退款订单") long paidOrderCount,
        @Schema(description = "下单会员去重数") long buyerCount,
        @Schema(description = "订单应付总额，元") String orderPrice,
        @Schema(description = "已支付订单应付总额，元") String paidPrice,
        @Schema(description = "商品优惠合计，元") String discountPrice,
        @Schema(description = "实收运费合计，元") String deliveryPrice,
        @Schema(description = "改价合计，元，正数为加价") String adjustmentPrice,
        @Schema(description = "使用积分合计") long usePoint,
        @Schema(description = "赠送积分合计") long givePoint,
        @Schema(description = "已完成退款笔数") long refundCount,
        @Schema(description = "已完成退款金额，元") String refundPrice)
        implements Serializable {

    /**
     * 按日统计行。
     */
    @Schema(description = "交易统计按日行")
    public record Day(
            @Schema(description = "自然日，YYYY-MM-DD") String day,
            @Schema(description = "当日创建订单数") long orderCount,
            @Schema(description = "当日创建且已支付订单数") long paidOrderCount,
            @Schema(description = "当日订单应付总额，元") String orderPrice,
            @Schema(description = "当日已支付订单应付总额，元") String paidPrice,
            @Schema(description = "当日完成退款金额，元") String refundPrice)
            implements Serializable {}

    /**
     * 本期与上期对比。
     */
    @Schema(description = "交易统计环比")
    public record Comparison(
            @Schema(description = "本期汇总") TradeStatisticsRes current,
            @Schema(description = "上一等长区间汇总") TradeStatisticsRes previous,
            @Schema(description = "订单数环比增长率，百分比刻度；上期为0时为空") Long orderCountGrowth,
            @Schema(description = "已支付金额环比增长率，百分比刻度；上期为0时为空") Long paidPriceGrowth)
            implements Serializable {}

    /**
     * 按日列表响应。
     */
    @Schema(description = "交易统计按日列表")
    public record DayList(@Schema(description = "按日期升序") List<Day> days) implements Serializable {}
}
