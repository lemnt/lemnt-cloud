package com.lemnt.order.application.fulfillment.executor;

import com.lemnt.order.application.fulfillment.converter.FulfillmentDTOConverter;
import com.lemnt.order.application.fulfillment.dto.OrderPageDTO;
import com.lemnt.order.application.fulfillment.qry.OrderPageQry;
import com.lemnt.order.domain.fulfillment.model.FulfillmentFilter;
import com.lemnt.order.domain.order.gateway.TradeOrderGateway;
import com.lemnt.order.domain.order.model.OrderRules;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.Set;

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
        String no =
                query.orderNo() == null || query.orderNo().isBlank()
                        ? null
                        : OrderRules.text(query.orderNo(), 40);
        String status = query.status() == null || query.status().isBlank() ? null : query.status();
        if (status != null
                && !Set.of(
                                "RESERVING",
                                "PENDING_PAYMENT",
                                "PAID",
                                "SHIPPED",
                                "COMPLETED",
                                "REFUNDED",
                                "CLOSED")
                        .contains(status)) {
            throw new IllegalArgumentException("状态参数不合法");
        }
        if (query.memberId() != null && query.memberId() <= 0) {
            throw new IllegalArgumentException("会员编号不合法");
        }
        if ((query.from() == null) != (query.to() == null)
                || (query.from() != null
                        && (query.from().isAfter(query.to())
                                || query.from().isBefore(LocalDate.of(1970, 1, 1))
                                || query.to().isAfter(LocalDate.of(9998, 12, 31))))) {
            throw new IllegalArgumentException("下单日期区间不合法");
        }
        var page =
                tradeOrderGateway.orders(
                        new FulfillmentFilter(
                                no,
                                status,
                                null,
                                query.memberId(),
                                (query.pageNum() - 1) * query.pageSize(),
                                query.pageSize(),
                                null,
                                query.from() == null ? null : query.from().atStartOfDay(),
                                query.to() == null ? null : query.to().plusDays(1).atStartOfDay()));
        return new OrderPageDTO(
                page.records().stream().map(FulfillmentDTOConverter::summary).toList(),
                page.total());
    }
}
