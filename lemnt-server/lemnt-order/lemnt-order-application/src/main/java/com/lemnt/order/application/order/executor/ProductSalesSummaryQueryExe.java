package com.lemnt.order.application.order.executor;

import com.lemnt.order.application.order.converter.ProductSalesStatisticsDTOConverter;
import com.lemnt.order.application.order.dto.ProductSalesStatisticsDTO;
import com.lemnt.order.application.order.qry.TradeStatisticsQry;
import com.lemnt.order.application.order.service.TradeStatisticsRangeService;
import com.lemnt.order.domain.order.gateway.ProductSalesStatisticsGateway;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * 商品销售概览查询。
 */
@Component
@RequiredArgsConstructor
public class ProductSalesSummaryQueryExe {

    private final ProductSalesStatisticsGateway productSalesStatisticsGateway;
    private final TradeStatisticsRangeService rangeService;

    /**
     * 查询区间内商品销售概览。
     *
     * @param qry 统计区间
     * @return 概览结果
     */
    public ProductSalesStatisticsDTO execute(TradeStatisticsQry qry) {
        var range = rangeService.resolve(qry);
        return ProductSalesStatisticsDTOConverter.toDto(
                productSalesStatisticsGateway.summary(range[0], range[1]));
    }
}
