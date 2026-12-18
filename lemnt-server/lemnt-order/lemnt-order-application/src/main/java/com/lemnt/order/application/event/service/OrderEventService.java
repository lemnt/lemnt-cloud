package com.lemnt.order.application.event.service;

import com.lemnt.order.application.order.service.OrderPersistenceService;
import com.lemnt.order.application.order.service.OrderRemoteService;
import com.lemnt.order.domain.aftersale.gateway.AfterSaleGateway;
import com.lemnt.order.domain.order.gateway.OrderEffectGateway;
import com.lemnt.order.domain.order.gateway.OrderEventHandler;
import com.lemnt.order.domain.order.gateway.TradeOrderGateway;
import com.lemnt.order.domain.order.model.OrderEvent;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.util.Set;

/** 回查只锁本库业务行，远端权益处理在提交后、无订单行锁时执行。 */
@Component
@RequiredArgsConstructor
public class OrderEventService implements OrderEventHandler {
    private final TradeOrderGateway orders;
    private final AfterSaleGateway afterSales;
    private final OrderPersistenceService persistence;
    private final OrderRemoteService remotes;
    private final OrderEffectGateway effects;

    /** 与写入方保持订单、售后的锁顺序，避免未提交期间读旧状态而误回滚半消息。 */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public boolean committed(OrderEvent event) {
        var order = orders.lockHeader(event.orderNo());
        if (order == null) return false;
        return switch (event.type()) {
            case PAID ->
                    Set.of("PAID", "SHIPPED", "COMPLETED", "REFUNDED").contains(order.status());
            case CLOSED -> "CLOSED".equals(order.status());
            case REFUNDED -> {
                var af = afterSales.lockAfterSale(event.refundNo());
                yield af != null
                        && order.orderNo().equals(af.orderNo())
                        && "REFUNDED".equals(af.status())
                        && (!event.full() || "REFUNDED".equals(order.status()));
            }
        };
    }

    /** 重复投递沿用订单号或售后号，禁止仅凭消息内容操作库存与权益。 */
    @Override
    public void handle(OrderEvent event) {
        if (event.type() == OrderEvent.Type.PAID) {
            remotes.paid(event.orderNo());
            return;
        }
        var order = persistence.findByOrderNo(event.orderNo());
        if (order == null || order.items().isEmpty()) throw new IllegalStateException("订单明细缺失");
        if (event.type() == OrderEvent.Type.CLOSED && "CLOSED".equals(order.status())) {
            effects.closed(order);
            return;
        }
        if (event.type() == OrderEvent.Type.REFUNDED) {
            var af = afterSales.afterSale(event.refundNo());
            if (af != null
                    && order.orderNo().equals(af.orderNo())
                    && "REFUNDED".equals(af.status())
                    && (!event.full() || "REFUNDED".equals(order.status()))) {
                effects.afterSaleCompleted(af, order, event.full());
                return;
            }
        }
        throw new IllegalStateException("订单或售后状态与事务消息不一致");
    }
}
