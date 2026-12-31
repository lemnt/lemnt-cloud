package com.lemnt.promotion.domain.coupon.gateway;

import com.lemnt.promotion.domain.coupon.model.GiftReceipt;

import java.util.List;

public interface GiftReceiptGateway {
    void register(
            String orderNo,
            Long memberId,
            Long templateId,
            List<Integer> sequence,
            Long historicalOperator);

    void markRefund(String orderNo, Long memberId, String scope);

    boolean hasRefund(String orderNo);

    boolean recalling(String no, Long template, Long member, Integer sequence);

    boolean decide(long id, long operator, String choice, String note);

    GiftReceipt get(long id);

    GiftReceipt lock(long id);

    GiftReceipt.Fact issued(GiftReceipt row);

    void finish(long id, String state, String reason, Long couponId, Long operatorId);

    void defer(long id, int expectedAttempts);

    List<Long> due(String orderNo, int limit);

    List<GiftReceipt> list(String orderNo, String state, long offset, int limit);

    long count(String orderNo, String state);
}
