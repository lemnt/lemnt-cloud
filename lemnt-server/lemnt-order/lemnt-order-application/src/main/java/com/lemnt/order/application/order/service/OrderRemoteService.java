package com.lemnt.order.application.order.service;

import com.lemnt.order.domain.order.gateway.TradeOrderGateway;
import com.lemnt.order.domain.inventory.gateway.InventoryGateway;
import com.lemnt.order.domain.order.gateway.OrderBenefitsGateway;
import com.lemnt.order.domain.order.gateway.OrderBenefitsProgressGateway;
import com.lemnt.order.domain.order.gateway.OrderEffectGateway;
import com.lemnt.order.domain.order.gateway.PromotionResourceGateway;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.util.Set;
import java.util.TreeMap;

/**
 * 下单同步扣减库存，支付后通过消息驱动权益确认。
 */
@Component
@RequiredArgsConstructor
public class OrderRemoteService {
    private final OrderPersistenceService orders;
    private final InventoryGateway inventory;
    private final OrderBenefitsGateway benefits;
    private final OrderLifecycleService lifecycle;
    private final OrderBenefitsProgressGateway progress;
    private final PromotionResourceGateway promotions;
    private final OrderPaidCompletionService completion;
    private final TradeOrderGateway orderGateway;
    private final OrderEffectGateway effects;

    /**
     * 下单同步扣减全部库存，原订单重试不会重复扣减。
     */
    public void reserve(String orderNo) {
        var order = orders.findByOrderNo(orderNo);
        if (order == null || order.items().isEmpty()) {
            throw new IllegalStateException("订单或订单明细不存在");
        }
        if ("REFUNDED".equals(order.status())) {
            return;
        }
        if ("CLOSED".equals(order.status())) {
            throw new IllegalStateException("订单已关闭，请查询原订单结果");
        }
        if ("RESERVING".equals(order.status())) {
            // 已进入待支付说明权益冻结和扣减均成功，重试只需补齐购物车处理。
            benefits.verify(orderNo);
            var quantities = new TreeMap<Long, Integer>();
            order.items()
                    .forEach(
                            item ->
                                    quantities.merge(
                                            item.productId(), item.quantity(), Math::addExact));
            for (var item : quantities.entrySet()) {
                if (!inventory.reserveStock(orderNo, item.getKey(), item.getValue())) {
                    lifecycle.reservationFailed(orderNo);
                    throw new IllegalStateException("库存扣减失败，已提交库存与券回滚补偿");
                }
            }
            lifecycle.reservationSucceeded(orderNo);
        }
        var current = orders.findByOrderNo(orderNo);
        if (current == null
                || !Set.of("PENDING_PAYMENT", "PAID", "SHIPPED", "COMPLETED")
                        .contains(current.status())) {
            throw new IllegalStateException("订单状态已变化，不能完成下单");
        }
        try {
            benefits.reserved(orderNo);
        } catch (RuntimeException exception) {
            var latest = orders.findByOrderNo(orderNo);
            if (latest != null && "PENDING_PAYMENT".equals(latest.status())) {
                lifecycle.reservationCallbackFailed(orderNo);
            }
            throw exception;
        }
        var completed = orders.findByOrderNo(orderNo);
        if (completed != null && completed.totalAmount().signum() == 0) {
            zeroPay(orderNo);
        }
    }

    /**
     * 零元订单在下单扣减成功后直接支付；重复调用保持幂等。
     */
    public void zeroPay(String orderNo) {
        var order = orders.findByOrderNo(orderNo);
        if (order == null || order.totalAmount().signum() != 0) {
            return;
        }
        if ("PENDING_PAYMENT".equals(order.status())) {
            lifecycle.zeroPay(orderNo);
        }
    }

    /**
     * 支付消息与 XXL-JOB 恢复共用入口，仅补偿支付权益和销量。
     */
    public void paid(String orderNo) {
        var order = orders.findByOrderNo(orderNo);
        // 已退款订单重放原支付通知时，不再次发放权益。
        if (order != null && "REFUNDED".equals(order.status())) {
            return;
        }
        if (order == null
                || !Set.of("PAID", "SHIPPED", "COMPLETED").contains(order.status())
                || order.items().isEmpty()) {
            throw new IllegalStateException("订单尚未支付或没有明细");
        }
        if (orderGateway.paidEffectsApplied(orderNo)) return;
        effects.paid(order);
        if (!progress.paid(orderNo)) throw new IllegalStateException("支付权益尚未全部确认");
        completion.finish(orderNo, promotions.paidRecord(orderNo));
    }

    /**
     * 关单后异步发送库存与优惠券的统一补偿消息。
     */
    public void closed(String orderNo) {
        var order = orders.findByOrderNo(orderNo);
        if (order == null || !"CLOSED".equals(order.status())) {
            throw new IllegalStateException("订单未关闭");
        }
        benefits.closed(orderNo);
    }
}
