package com.lemnt.order.infrastructure.order.mapper;

import com.lemnt.order.domain.order.model.ProductSalesSort;
import com.lemnt.order.domain.order.model.ProductSalesStatistics;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 商品销售统计实时聚合查询。
 */
@Mapper
public interface ProductSalesStatisticsMapper {

    /** 区间销售概览，退款金额按售后完成时间单独取。 */
    ProductSalesStatistics.Summary summary(
            @Param("from") LocalDateTime from, @Param("until") LocalDateTime until);

    /** 按订单创建自然日聚合。 */
    List<ProductSalesStatistics.Day> days(
            @Param("from") LocalDateTime from, @Param("until") LocalDateTime until);

    /** 排行分页，排序维度只接受枚举白名单。 */
    List<ProductSalesStatistics.Rank> rankPage(
            @Param("from") LocalDateTime from,
            @Param("until") LocalDateTime until,
            @Param("sort") ProductSalesSort sort,
            @Param("offset") long offset,
            @Param("limit") int limit);

    /** 排行总数，即区间内产生销售的SPU去重数。 */
    long rankCount(@Param("from") LocalDateTime from, @Param("until") LocalDateTime until);
}
