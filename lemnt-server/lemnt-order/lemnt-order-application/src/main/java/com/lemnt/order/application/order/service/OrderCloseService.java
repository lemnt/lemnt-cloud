package com.lemnt.order.application.order.service;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.order.application.promotion.service.ActivityOrderLifecycleService;
import com.lemnt.order.domain.order.gateway.OrderEventGateway;
import com.lemnt.order.domain.order.gateway.TradeOrderGateway;
import com.lemnt.order.domain.order.model.OrderEvent;
import com.lemnt.order.domain.order.model.TradeOperator;
import com.lemnt.order.domain.order.model.TradeOrder;
import com.lemnt.order.domain.payment.gateway.PaymentGateway;
import com.lemnt.order.domain.payment.gateway.TradePaymentGateway;
import com.lemnt.order.domain.payment.gateway.WalletOrderLockGateway;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.util.Set;

/**
 * 交易订单关闭命令执行器。
 */
@Component
@RequiredArgsConstructor
public class OrderCloseService {
    private final OrderPersistenceService orderPersistenceService;
    private final TradeOrderGateway tradeOrderGateway;
    private final TradePaymentGateway payments;
    private final PaymentGateway paymentOrders;
    private final OrderEventGateway events;
    private final ActivityOrderLifecycleService activities;
    private final OrderLogService logs;
    private final WalletOrderLockGateway walletLock;

    /**
     * 在本地事务关闭未支付订单，在事务内登记库存与券的补偿消息。
     */
    @Transactional(rollbackFor = Exception.class)
    public boolean execute(String orderNo) {
        return execute(orderNo, TradeOperator.system());
    }

    /**
     * 会员取消核对归属，后台定时关单显式使用系统操作者。
     */
    @Transactional(rollbackFor = Exception.class)
    public boolean execute(String orderNo, TradeOperator operator) {
        if (orderNo == null || orderNo.isBlank()) {
            throw new IllegalArgumentException("订单号不能为空");
        }
        // 先拿跨服务订单锁，再拿本库行锁，与钱包扣款的顺序一致。
        walletLock.lock(orderNo);
        TradeOrder order = orderPersistenceService.findByOrderNoForUpdate(orderNo);
        if (order == null) {
            throw new IllegalArgumentException("订单不存在");
        }
        if (operator.userType() == 1 && !operator.userId().equals(order.memberId())) {
            throw new ServiceException("订单不存在", 400);
        }
        if ("CLOSED".equals(order.status())) {
            return true;
        }
        if (!Set.of("PENDING_PAYMENT", "RESERVING").contains(order.status())) {
            return false;
        }
        var attempts = payments.findByOrderNo(orderNo);
        if (attempts.stream().anyMatch(v -> !Set.of("WAITING", "CLOSED").contains(v.status())))
            return false;
        if (!tradeOrderGateway.transitionStatus(orderNo, order.status(), "CLOSED")) {
            return false;
        }
        logs.record(
                order,
                order.status(),
                "CLOSED",
                operator.userType() == 1 ? 40 : 41,
                operator,
                operator.userType() == 1 ? "用户取消订单" : "系统取消未支付订单");
        activities.closed(orderNo);
        events.send(OrderEvent.closed(orderNo));
        // 兼容历史未冻结金额的支付尝试，已准备但尚未建单时也要封住迟到请求。
        if (!attempts.isEmpty() || tradeOrderGateway.paymentPreparedAmount(orderNo) != null)
            paymentOrders.close(orderNo);
        return true;
    }
}
