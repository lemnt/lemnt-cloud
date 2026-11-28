package com.lemnt.order.application.order.executor;

import com.lemnt.order.application.order.converter.ProductSalesStatisticsDTOConverter;
import com.lemnt.order.application.order.dto.ProductSalesStatisticsDTO;
import com.lemnt.order.application.order.qry.TradeStatisticsQry;
import com.lemnt.order.application.order.service.TradeStatisticsRangeService;
import com.lemnt.order.domain.order.gateway.ProductSalesStatisticsGateway;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.util.List;

/**
 * 商品销售按日列表查询。
 */
@Component
@RequiredArgsConstructor
public class ProductSalesDayListQueryExe {

    private final ProductSalesStatisticsGateway productSalesStatisticsGateway;
    private final TradeStatisticsRangeService rangeService;

    /**
     * 按订单创建自然日升序返回销售行。
     *
     * @param qry 统计区间
     * @return 按日聚合列表
     */
    public List<ProductSalesStatisticsDTO.Day> execute(TradeStatisticsQry qry) {
        var range = rangeService.resolve(qry);
        return productSalesStatisticsGateway.days(range[0], range[1]).stream()
                .map(ProductSalesStatisticsDTOConverter::toDay)
                .toList();
    }
}
