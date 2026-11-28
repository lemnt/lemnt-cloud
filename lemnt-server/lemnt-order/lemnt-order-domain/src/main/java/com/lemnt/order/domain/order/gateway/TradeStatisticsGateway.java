package com.lemnt.order.domain.order.gateway;

import com.lemnt.order.domain.order.model.TradeStatistics;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 交易统计存储边界，全部为实时聚合，不落统计表。
 *
 * <p>区间一律左闭右开，避免跨日重复计数。
 */
public interface TradeStatisticsGateway {

    /**
     * 订单创建时间落在区间内的汇总。
     */
    TradeStatistics.Summary summary(LocalDateTime from, LocalDateTime until);

    /**
     * 按订单创建自然日升序返回聚合行。
     */
    List<TradeStatistics.Day> days(LocalDateTime from, LocalDateTime until);
}
