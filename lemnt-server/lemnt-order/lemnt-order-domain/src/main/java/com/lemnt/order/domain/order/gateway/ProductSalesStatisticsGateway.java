package com.lemnt.order.domain.order.gateway;

import com.lemnt.common.domain.model.PageResult;
import com.lemnt.order.domain.order.model.ProductSalesSort;
import com.lemnt.order.domain.order.model.ProductSalesStatistics;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 商品销售统计存储边界，实时聚合，不落统计表。
 *
 * <p>销售事实属于交易上下文，因此该统计位于 lemnt-order 而非 lemnt-product；
 * 商品服务只提供商品自身维度（浏览、库存、上下架）。
 */
public interface ProductSalesStatisticsGateway {

    /**
     * 区间销售概览。
     */
    ProductSalesStatistics.Summary summary(LocalDateTime from, LocalDateTime until);

    /**
     * 按订单创建自然日升序返回销售行。
     */
    List<ProductSalesStatistics.Day> days(LocalDateTime from, LocalDateTime until);

    /**
     * 按指定维度排行的分页结果。
     *
     * @param from 起始时间，含
     * @param until 结束时间，不含
     * @param sort 排序维度，仅接受白名单值
     * @param offset 起始行
     * @param limit 页大小
     * @return 排行分页
     */
    PageResult<ProductSalesStatistics.Rank> rank(
            LocalDateTime from, LocalDateTime until, ProductSalesSort sort, long offset, int limit);
}
