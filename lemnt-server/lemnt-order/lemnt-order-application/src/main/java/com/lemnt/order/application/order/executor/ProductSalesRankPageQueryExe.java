package com.lemnt.order.application.order.executor;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.common.domain.model.PageResult;
import com.lemnt.order.application.order.converter.ProductSalesStatisticsDTOConverter;
import com.lemnt.order.application.order.dto.ProductSalesStatisticsDTO;
import com.lemnt.order.application.order.qry.ProductSalesRankPageQry;
import com.lemnt.order.application.order.qry.TradeStatisticsQry;
import com.lemnt.order.application.order.service.TradeStatisticsRangeService;
import com.lemnt.order.domain.order.gateway.ProductSalesStatisticsGateway;
import com.lemnt.order.domain.order.model.ProductSalesSort;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * 商品销售排行分页查询。
 */
@Component
@RequiredArgsConstructor
public class ProductSalesRankPageQueryExe {

    private final ProductSalesStatisticsGateway productSalesStatisticsGateway;
    private final TradeStatisticsRangeService rangeService;

    /**
     * 按销量或销售额排行，同值时按SPU编号升序保证翻页稳定。
     *
     * @param qry 分页与区间条件
     * @return 排行分页结果
     */
    public PageResult<ProductSalesStatisticsDTO.Rank> execute(ProductSalesRankPageQry qry) {
        if (qry.pageNum() == null
                || qry.pageNum() < 1
                || qry.pageSize() == null
                || qry.pageSize() < 1
                || qry.pageSize() > 100) {
            throw new ServiceException("分页参数不合法", 400);
        }
        var range = rangeService.resolve(new TradeStatisticsQry(qry.from(), qry.until()));
        long offset = (long) (qry.pageNum() - 1) * qry.pageSize();
        var page =
                productSalesStatisticsGateway.rank(
                        range[0],
                        range[1],
                        ProductSalesSort.from(qry.sort()),
                        offset,
                        qry.pageSize());

        return PageResult.of(
                page.getRecords().stream().map(ProductSalesStatisticsDTOConverter::toRank).toList(),
                page.getTotal());
    }
}
