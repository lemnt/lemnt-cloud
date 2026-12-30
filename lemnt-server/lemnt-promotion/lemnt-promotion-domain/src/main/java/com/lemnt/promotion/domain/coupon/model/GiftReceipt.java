package com.lemnt.promotion.domain.coupon.model;

import java.time.LocalDateTime;

/**
 * One unit of the paid order's frozen template/count promise. Coupon id is an actual issue fact.
 */
public record GiftReceipt(
        Long id,
        String orderNo,
        Long memberId,
        Long templateId,
        int giftSequence,
        String refundScope,
        String state,
        String reason,
        Long couponId,
        int attempts,
        Long operatorId,
        String decision,
        Long decisionOperator,
        String decisionNote,
        Long historicalOperator,
        LocalDateTime updateTime) {
    public record Fact(Long id, boolean deleted, String status) {}
}
