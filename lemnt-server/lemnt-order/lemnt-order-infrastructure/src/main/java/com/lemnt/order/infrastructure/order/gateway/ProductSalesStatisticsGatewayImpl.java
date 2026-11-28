package com.lemnt.order.infrastructure.order.gateway;

import com.lemnt.common.domain.model.PageResult;
import com.lemnt.order.domain.order.gateway.ProductSalesStatisticsGateway;
import com.lemnt.order.domain.order.model.ProductSalesSort;
import com.lemnt.order.domain.order.model.ProductSalesStatistics;
import com.lemnt.order.infrastructure.order.mapper.ProductSalesStatisticsMapper;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 商品销售统计实时聚合实现。
 *
 * <p>排行按 SPU 分组，MyBatis-Plus 的 {@code Page} 在 {@code GROUP BY} 下生成的 count 语句不可靠，
 * 因此分页用计数 + LIMIT/OFFSET 两条查询，不交给插件拼接。
 */
@Component
@RequiredArgsConstructor
public class ProductSalesStatisticsGatewayImpl implements ProductSalesStatisticsGateway {

    private final ProductSalesStatisticsMapper productSalesStatisticsMapper;

    @Override
    public ProductSalesStatistics.Summary summary(LocalDateTime from, LocalDateTime until) {
        return productSalesStatisticsMapper.summary(from, until);
    }

    @Override
    public List<ProductSalesStatistics.Day> days(LocalDateTime from, LocalDateTime until) {
        return productSalesStatisticsMapper.days(from, until);
    }

    @Override
    public PageResult<ProductSalesStatistics.Rank> rank(
            LocalDateTime from,
            LocalDateTime until,
            ProductSalesSort sort,
            long offset,
            int limit) {
        long total = productSalesStatisticsMapper.rankCount(from, until);
        if (total == 0 || offset >= total) {
            return PageResult.of(List.of(), total);
        }
        return PageResult.of(
                productSalesStatisticsMapper.rankPage(from, until, sort, offset, limit), total);
    }
}
