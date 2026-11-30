package com.lemnt.order.application.order.service;

import com.lemnt.order.domain.order.gateway.TradeOrderGateway;
import com.lemnt.order.domain.order.model.TradeOrder;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

/**
 * 支付准备先固定原金额，RPC超时也不能允许后台调价改变渠道应付。
 */
@Component
@RequiredArgsConstructor
public class OrderPaymentPreparationService {
    private final OrderPersistenceService orders;
    private final TradeOrderGateway paymentFacts;

    @Transactional(rollbackFor = Exception.class)
    public TradeOrder prepare(String no) {
        var order = orders.findByOrderNoForUpdate(no);
        if (order == null
                || !"PENDING_PAYMENT".equals(order.status())
                || order.totalAmount().signum() <= 0) throw new IllegalStateException("订单不允许发起支付");
        var frozen = paymentFacts.paymentPreparedAmount(no);
        if (frozen != null) {
            if (frozen.compareTo(order.totalAmount()) != 0) {
                throw new IllegalStateException("订单应付与原支付准备金额不一致");
            }
            return order;
        }
        if (!paymentFacts.freezePaymentAmount(no, order.totalAmount())) {
            throw new IllegalStateException("订单支付准备状态冲突");
        }
        return order;
    }
}
