package com.lemnt.order.infrastructure.order.mapper;

import com.lemnt.order.domain.order.model.TradeStatistics;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 交易统计实时聚合查询。
 */
@Mapper
public interface TradeStatisticsMapper {

    /** 区间订单汇总，退款笔数与金额来自售后单完成记录。 */
    TradeStatistics.Summary summary(
            @Param("from") LocalDateTime from, @Param("until") LocalDateTime until);

    /** 按订单创建自然日聚合。 */
    List<TradeStatistics.Day> days(
            @Param("from") LocalDateTime from, @Param("until") LocalDateTime until);
}
