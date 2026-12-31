package com.lemnt.promotion.application.coupon.service;

import com.lemnt.promotion.domain.coupon.gateway.GiftReceiptGateway;
import com.lemnt.promotion.domain.order.model.PromotionOrderResources;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.TreeMap;
import java.util.stream.IntStream;

/**
 * Called under the existing order fence, inside PAID/AFTER_SALE's own transaction. Local writes
 * only.
 */
@Component
@RequiredArgsConstructor
public class GiftObligationService {
    private final GiftReceiptGateway receipts;

    public boolean recalling(com.lemnt.promotion.domain.coupon.model.Coupon coupon) {
        return coupon.sourceOrderNo() != null
                && receipts.recalling(
                        coupon.sourceOrderNo(),
                        coupon.templateId(),
                        coupon.memberId(),
                        coupon.giftSequence());
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void register(
            PromotionOrderResources order, boolean partialRefund, Long historicalOperator) {
        var gifts = order.giftCounts();
        if (gifts == null) {
            if (!partialRefund) throw new IllegalStateException("原单赠券快照缺失：请核对订单服务版本及历史原单，不能推断为零张");
            // A verified refund is never hostage to an unknown historical entitlement.
            // Fence off any existing proven rows; do not invent a quantity or reissue a coupon.
            receipts.markRefund(
                    order.orderNo(),
                    order.memberId(),
                    "REFUNDED".equals(order.status()) ? "FULL" : "PARTIAL");
            return;
        }
        if (gifts.isEmpty()) return;
        if (gifts.size() > 20
                || gifts.entrySet().stream()
                        .anyMatch(
                                e ->
                                        e.getKey() == null
                                                || e.getKey() <= 0
                                                || e.getValue() == null
                                                || e.getValue() < 1
                                                || e.getValue() > 100))
            throw new IllegalStateException("原订单赠券快照不合法");
        // Consistent template/ordinal order, one bounded multi-row insert per frozen template.
        for (var e : new TreeMap<>(gifts).entrySet())
            receipts.register(
                    order.orderNo(),
                    order.memberId(),
                    e.getKey(),
                    IntStream.rangeClosed(1, e.getValue()).boxed().toList(),
                    historicalOperator);
        if ("REFUNDED".equals(order.status()))
            receipts.markRefund(order.orderNo(), order.memberId(), "FULL");
        else if (partialRefund || receipts.hasRefund(order.orderNo()))
            receipts.markRefund(order.orderNo(), order.memberId(), "PARTIAL");
    }
}
