package com.lemnt.order.infrastructure.order.gateway;

import com.lemnt.order.domain.order.gateway.TradeStatisticsGateway;
import com.lemnt.order.domain.order.model.TradeStatistics;
import com.lemnt.order.infrastructure.order.mapper.TradeStatisticsMapper;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 交易统计实时聚合实现。
 */
@Component
@RequiredArgsConstructor
public class TradeStatisticsGatewayImpl implements TradeStatisticsGateway {

    private final TradeStatisticsMapper tradeStatisticsMapper;

    @Override
    public TradeStatistics.Summary summary(LocalDateTime from, LocalDateTime until) {
        return tradeStatisticsMapper.summary(from, until);
    }

    @Override
    public List<TradeStatistics.Day> days(LocalDateTime from, LocalDateTime until) {
        return tradeStatisticsMapper.days(from, until);
    }
}
