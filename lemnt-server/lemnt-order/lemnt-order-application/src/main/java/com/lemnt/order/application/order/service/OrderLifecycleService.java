package com.lemnt.order.application.order.service;

import com.lemnt.order.application.promotion.service.ActivityOrderLifecycleService;
import com.lemnt.order.domain.fulfillment.gateway.InventoryConfirmationGateway;
import com.lemnt.order.domain.order.gateway.OrderEffectGateway;
import com.lemnt.order.domain.order.gateway.TradeOrderGateway;
import com.lemnt.order.domain.order.model.TradeOperator;
import com.lemnt.order.domain.payment.gateway.TradePaymentGateway;
import com.lemnt.order.domain.payment.gateway.WalletOrderLockGateway;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.util.Set;

/**
 * 结算生命周期服务。
 */
@Component
@RequiredArgsConstructor
public class OrderLifecycleService {
    private final InventoryConfirmationGateway inventoryConfirmationGateway;
    private final OrderPersistenceService orderPersistenceService;
    private final TradeOrderGateway tradeOrderGateway;
    private final OrderLogService logs;
    private final OrderEffectGateway effects;
    private final ActivityOrderLifecycleService activities;
    private final WalletOrderLockGateway walletLock;
    private final TradePaymentGateway payments;

    /**
     * 库存预留成功。
     */
    @Transactional(rollbackFor = Exception.class)
    public void reservationSucceeded(String orderNo) {
        var order = orderPersistenceService.findByOrderNoForUpdate(orderNo);
        if (order == null) {
            throw new IllegalArgumentException("订单不存在");
        }
        if (!"RESERVING".equals(order.status())) {
            return;
        }
        activities.reserved(orderNo);
        if (!tradeOrderGateway.transitionStatus(orderNo, "RESERVING", "PENDING_PAYMENT")) {
            throw new IllegalStateException("订单状态冲突");
        }
    }

    /**
     * 库存预留失败。
     */
    @Transactional(rollbackFor = Exception.class)
    public void reservationFailed(String orderNo) {
        var order = orderPersistenceService.findByOrderNoForUpdate(orderNo);
        if (order == null) {
            throw new IllegalArgumentException("订单不存在");
        }
        if (!"RESERVING".equals(order.status())) {
            return;
        }
        if (!tradeOrderGateway.transitionStatus(orderNo, "RESERVING", "CLOSED")) {
            throw new IllegalStateException("订单状态冲突");
        }
        activities.closed(orderNo);
        effects.closed(order);
        logs.record(order, "RESERVING", "CLOSED", 41, TradeOperator.system(), "库存预占失败，系统取消订单");
    }

    /**
     * 库存已预占但商城同步回调失败：关闭订单，交由统一补偿恢复 SKU 库存与活动库存。
     */
    @Transactional(rollbackFor = Exception.class)
    public boolean reservationCallbackFailed(String orderNo) {
        walletLock.lock(orderNo);
        var order = orderPersistenceService.findByOrderNoForUpdate(orderNo);
        if (order == null) {
            throw new IllegalArgumentException("订单不存在");
        }
        if (!"PENDING_PAYMENT".equals(order.status())
                || payments.findByOrderNo(orderNo).stream()
                        .anyMatch(payment -> "SUCCESS".equals(payment.status()))) {
            return false;
        }
        if (!tradeOrderGateway.transitionStatus(orderNo, "PENDING_PAYMENT", "CLOSED")) {
            throw new IllegalStateException("订单状态冲突");
        }
        activities.closed(orderNo);
        effects.closed(order);
        logs.record(
                order, "PENDING_PAYMENT", "CLOSED", 41, TradeOperator.system(), "商城预占回调失败，系统取消订单");
        return true;
    }

    /**
     * 零元订单无需支付渠道，库存与商城预占成功后直接进入已支付。
     */
    @Transactional(rollbackFor = Exception.class)
    public void zeroPay(String orderNo) {
        var order = orderPersistenceService.findByOrderNoForUpdate(orderNo);
        if (order == null) {
            throw new IllegalArgumentException("订单不存在");
        }
        if (order.totalAmount().signum() != 0) throw new IllegalStateException("只有零现金订单可自动支付");
        if ("PAID".equals(order.status())) {
            return;
        }
        if (!"PENDING_PAYMENT".equals(order.status())) {
            throw new IllegalStateException("订单状态不允许零元支付");
        }
        if (!tradeOrderGateway.transitionStatus(orderNo, "PENDING_PAYMENT", "PAID")) {
            throw new IllegalStateException("订单状态冲突");
        }
        activities.paid(orderNo);
        effects.paid(order);
        logs.record(order, "PENDING_PAYMENT", "PAID", 42, TradeOperator.system(), "零元订单自动支付");
    }

    /**
     * 库存已确认。
     */
    @Transactional(rollbackFor = Exception.class)
    public void inventoryConfirmed(String orderNo) {
        var order = orderPersistenceService.findByOrderNoForUpdate(orderNo);
        if (order == null || !Set.of("PAID", "SHIPPED", "COMPLETED").contains(order.status())) {
            throw new IllegalStateException("订单状态不允许确认库存");
        }
        inventoryConfirmationGateway.confirmInventory(orderNo, tradeOrderGateway.databaseNow());
    }
}
