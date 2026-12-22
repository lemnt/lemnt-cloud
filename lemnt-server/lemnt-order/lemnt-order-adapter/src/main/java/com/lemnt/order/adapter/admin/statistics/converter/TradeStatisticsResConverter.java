package com.lemnt.order.adapter.admin.statistics.converter;

import com.lemnt.order.adapter.admin.statistics.req.TradeStatisticsReq;
import com.lemnt.order.adapter.admin.statistics.res.TradeStatisticsRes;
import com.lemnt.order.application.order.dto.TradeSummaryDTO;
import com.lemnt.order.application.order.qry.TradeStatisticsQry;

import java.math.BigDecimal;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * 交易统计 HTTP 边界转换。
 *
 * <p>请求的 {@code to} 含当天，展开为应用层右开区间；金额统一按两位小数输出字符串，
 * 空值按 0 处理，与支付趋势接口一致。
 */
public final class TradeStatisticsResConverter {

    private static final DateTimeFormatter DAY = DateTimeFormatter.ISO_LOCAL_DATE;

    private TradeStatisticsResConverter() {}

    /**
     * 查询条件转换，结束日期后移一天以形成右开区间。
     */
    public static TradeStatisticsQry toQry(TradeStatisticsReq req) {
        return new TradeStatisticsQry(req.from(), req.to().plusDays(1));
    }

    public static TradeStatisticsRes toRes(TradeSummaryDTO dto) {
        return new TradeStatisticsRes(
                dto.orderCount(),
                dto.paidOrderCount(),
                dto.buyerCount(),
                amount(dto.orderPrice()),
                amount(dto.paidPrice()),
                amount(dto.discountPrice()),
                amount(dto.deliveryPrice()),
                amount(dto.adjustmentPrice()),
                dto.usePoint(),
                dto.givePoint(),
                dto.refundCount(),
                amount(dto.refundPrice()));
    }

    public static List<TradeStatisticsRes.Day> toDays(List<TradeSummaryDTO.Day> values) {
        return values.stream()
                .map(
                        v ->
                                new TradeStatisticsRes.Day(
                                        v.day() == null ? null : v.day().format(DAY),
                                        v.orderCount(),
                                        v.paidOrderCount(),
                                        amount(v.orderPrice()),
                                        amount(v.paidPrice()),
                                        amount(v.refundPrice())))
                .toList();
    }

    public static TradeStatisticsRes.Comparison toComparison(TradeSummaryDTO.Comparison value) {
        return new TradeStatisticsRes.Comparison(
                toRes(value.current()),
                toRes(value.previous()),
                value.orderCountGrowth(),
                value.paidPriceGrowth());
    }

    private static String amount(BigDecimal value) {
        return (value == null ? BigDecimal.ZERO : value).setScale(2).toPlainString();
    }
}
