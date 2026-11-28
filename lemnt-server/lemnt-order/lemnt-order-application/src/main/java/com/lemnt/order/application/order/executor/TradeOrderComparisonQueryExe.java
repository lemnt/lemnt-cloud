package com.lemnt.order.application.order.executor;

import com.lemnt.order.application.order.converter.TradeSummaryDTOConverter;
import com.lemnt.order.application.order.dto.TradeSummaryDTO;
import com.lemnt.order.application.order.qry.TradeStatisticsQry;
import com.lemnt.order.application.order.service.TradeStatisticsRangeService;
import com.lemnt.order.domain.order.gateway.TradeStatisticsGateway;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * 交易统计环比查询，本期与上一等长区间对比。
 */
@Component
@RequiredArgsConstructor
public class TradeOrderComparisonQueryExe {

    private final TradeStatisticsGateway tradeStatisticsGateway;
    private final TradeStatisticsRangeService rangeService;

    /**
     * 上期取不到数据时增长率返回 null，由前端显示为「无对比数据」，不折算成 0%。
     *
     * @param qry 本期区间
     * @return 本期、上期与两项增长率
     */
    public TradeSummaryDTO.Comparison execute(TradeStatisticsQry qry) {
        var current = rangeService.resolve(qry);
        var previous = rangeService.previous(qry);
        var now =
                TradeSummaryDTOConverter.toDto(
                        tradeStatisticsGateway.summary(current[0], current[1]));
        var before =
                TradeSummaryDTOConverter.toDto(
                        tradeStatisticsGateway.summary(previous[0], previous[1]));

        return new TradeSummaryDTO.Comparison(
                now,
                before,
                growth(now.orderCount(), before.orderCount()),
                growthPrice(now.paidPrice(), before.paidPrice()));
    }

    /** 整数量的百分比增长率。 */
    private Long growth(long current, long previous) {
        return previous == 0 ? null : (current - previous) * 100 / previous;
    }

    /** 金额的百分比增长率，先按两位精度除法再取整。 */
    private Long growthPrice(BigDecimal current, BigDecimal previous) {
        if (previous == null || previous.compareTo(BigDecimal.ZERO) == 0) {
            return null;
        }
        return current.subtract(previous)
                .multiply(BigDecimal.valueOf(100))
                .divide(previous, 0, RoundingMode.HALF_UP)
                .longValue();
    }
}
