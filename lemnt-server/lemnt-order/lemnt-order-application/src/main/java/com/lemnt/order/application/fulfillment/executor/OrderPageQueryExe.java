package com.lemnt.order.application.fulfillment.executor;

import com.lemnt.order.application.fulfillment.converter.FulfillmentDTOConverter;
import com.lemnt.order.application.fulfillment.dto.OrderPageDTO;
import com.lemnt.order.application.fulfillment.qry.AdminOrderFilters;
import com.lemnt.order.application.fulfillment.qry.OrderPageQry;
import com.lemnt.order.domain.order.gateway.TradeOrderGateway;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

/** 订单分页查询执行器。 */
@Component
@RequiredArgsConstructor
public class OrderPageQueryExe {
    private final TradeOrderGateway tradeOrderGateway;

    /** 执行订单分页查询。 */
    public OrderPageDTO execute(OrderPageQry query) {
        if (query == null
                || query.pageNum() < 1
                || query.pageNum() > 1000000
                || query.pageSize() < 1
                || query.pageSize() > 100) {
            throw new IllegalArgumentException("分页参数不合法");
        }
        var page =
                tradeOrderGateway.orders(
                        AdminOrderFilters.create(
                                query.orderNo(),
                                query.status(),
                                query.memberId(),
                                query.from(),
                                query.to(),
                                (query.pageNum() - 1) * query.pageSize(),
                                query.pageSize()));
        return new OrderPageDTO(
                page.records().stream().map(FulfillmentDTOConverter::summary).toList(),
                page.total());
    }
}
