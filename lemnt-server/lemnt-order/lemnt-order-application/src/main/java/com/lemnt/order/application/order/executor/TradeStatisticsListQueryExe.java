package com.lemnt.order.application.order.executor;

import com.lemnt.order.application.order.dto.TradeSummaryDTO;
import com.lemnt.order.application.order.qry.TradeStatisticsQry;
import com.lemnt.order.application.order.service.TradeStatisticsRangeService;
import com.lemnt.order.domain.order.gateway.TradeStatisticsGateway;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.util.List;

/**
 * 交易统计按日列表查询。
 */
@Component
@RequiredArgsConstructor
public class TradeStatisticsListQueryExe {

    private final TradeStatisticsGateway tradeStatisticsGateway;
    private final TradeStatisticsRangeService rangeService;

    /**
     * 按订单创建自然日升序返回聚合行，退款按售后完成日归期。
     *
     * @param qry 统计区间
     * @return 按日聚合列表
     */
    public List<TradeSummaryDTO.Day> execute(TradeStatisticsQry qry) {
        var range = rangeService.resolve(qry);
        return tradeStatisticsGateway.days(range[0], range[1]).stream()
                .map(
                        v ->
                                new TradeSummaryDTO.Day(
                                        v.day(),
                                        v.orderCount(),
                                        v.paidOrderCount(),
                                        v.orderPrice(),
                                        v.paidPrice(),
                                        v.refundPrice()))
                .toList();
    }
}
