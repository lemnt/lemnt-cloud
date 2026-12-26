package com.lemnt.order.application.fulfillment.executor;

import com.lemnt.order.domain.order.gateway.TradeOrderGateway;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

/** 运营记录仅持有交易订单主键时，按真实主键精确解析业务订单号。 */
@Component
@RequiredArgsConstructor
public class OrderReferenceQueryExe {
    private final TradeOrderGateway orders;

    @Transactional(readOnly = true)
    public String execute(Long orderId) {
        if (orderId == null || orderId <= 0) {
            return null;
        }
        return orders.orderNoById(orderId);
    }
}
