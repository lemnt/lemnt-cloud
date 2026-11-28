package com.lemnt.order.application.order.executor;

import com.lemnt.order.application.order.converter.TradeSummaryDTOConverter;
import com.lemnt.order.application.order.dto.TradeSummaryDTO;
import com.lemnt.order.application.order.qry.TradeStatisticsQry;
import com.lemnt.order.application.order.service.TradeStatisticsRangeService;
import com.lemnt.order.domain.order.gateway.TradeStatisticsGateway;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * 交易统计汇总查询。
 */
@Component
@RequiredArgsConstructor
public class TradeSummaryQueryExe {

    private final TradeStatisticsGateway tradeStatisticsGateway;
    private final TradeStatisticsRangeService rangeService;

    /**
     * 查询区间内订单与退款汇总。
     *
     * @param qry 统计区间
     * @return 汇总结果
     */
    public TradeSummaryDTO execute(TradeStatisticsQry qry) {
        var range = rangeService.resolve(qry);
        return TradeSummaryDTOConverter.toDto(tradeStatisticsGateway.summary(range[0], range[1]));
    }
}
