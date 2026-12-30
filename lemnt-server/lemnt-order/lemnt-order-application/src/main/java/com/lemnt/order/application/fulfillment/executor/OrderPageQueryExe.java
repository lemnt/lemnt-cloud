package com.lemnt.order.application.fulfillment.executor;

import com.lemnt.order.application.fulfillment.converter.FulfillmentDTOConverter;
import com.lemnt.order.application.fulfillment.dto.AdminOrderStatusCountsDTO;
import com.lemnt.order.application.fulfillment.dto.OrderPageDTO;
import com.lemnt.order.application.fulfillment.qry.AdminOrderFilters;
import com.lemnt.order.application.fulfillment.qry.OrderPageQry;
import com.lemnt.order.domain.order.gateway.TradeOrderGateway;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;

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
                                query.pageSize(),
                                query.trackingNo(),
                                query.deliveryType(),
                                query.receiverName(),
                                query.receiverMobile()));
        return new OrderPageDTO(
                page.records().stream().map(FulfillmentDTOConverter::summary).toList(),
                page.total());
    }

    /** 状态页签只忽略当前状态，保留所有其它筛选；一次 GROUP BY，不读取当前分页。 */
    public AdminOrderStatusCountsDTO statusCounts(OrderPageQry query) {
        var filter =
                AdminOrderFilters.create(
                        query.orderNo(),
                        null,
                        query.memberId(),
                        query.from(),
                        query.to(),
                        0,
                        1,
                        query.trackingNo(),
                        query.deliveryType(),
                        query.receiverName(),
                        query.receiverMobile());
        var counts = new LinkedHashMap<String, Long>();
        long total = 0L;
        for (var row : tradeOrderGateway.adminStatusCounts(filter)) {
            total = Math.addExact(total, row.count());
            counts.merge(row.status(), row.count(), Math::addExact);
        }
        return new AdminOrderStatusCountsDTO(total, counts);
    }
}
