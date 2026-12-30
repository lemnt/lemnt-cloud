package com.lemnt.promotion.infrastructure.coupon.gateway;

import com.lemnt.promotion.domain.coupon.gateway.GiftReceiptGateway;
import com.lemnt.promotion.domain.coupon.model.GiftReceipt;
import com.lemnt.promotion.infrastructure.coupon.mapper.GiftReceiptMapper;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
public class GiftReceiptGatewayImpl implements GiftReceiptGateway {
    private final GiftReceiptMapper mapper;

    public void register(
            String no, Long member, Long template, List<Integer> seq, Long historicalOperator) {
        mapper.register(no, member, template, seq, historicalOperator);
    }

    public void markRefund(String no, Long member, String scope) {
        mapper.markRefund(no, member, scope);
    }

    public boolean hasRefund(String no) {
        return mapper.hasRefund(no);
    }

    public boolean recalling(String no, Long template, Long member, Integer sequence) {
        return mapper.recalling(no, template, member, sequence);
    }

    public boolean decide(long id, long operator, String choice, String note) {
        return mapper.decide(id, operator, choice, note) == 1;
    }

    public GiftReceipt get(long id) {
        return mapper.get(id);
    }

    public GiftReceipt lock(long id) {
        return mapper.lock(id);
    }

    public GiftReceipt.Fact issued(GiftReceipt row) {
        return mapper.issued(row);
    }

    public void finish(long id, String state, String reason, Long coupon, Long operator) {
        if (mapper.finish(id, state, reason, coupon, operator) != 1)
            throw new IllegalStateException("赠券处理记录缺失");
    }

    public void defer(long id, int expectedAttempts) {
        mapper.defer(id, expectedAttempts);
    }

    public List<Long> due(String no, int limit) {
        return mapper.due(no, limit);
    }

    public List<GiftReceipt> list(String no, String state, long offset, int limit) {
        return mapper.list(no, state, offset, limit);
    }

    public long count(String no, String state) {
        return mapper.count(no, state);
    }
}
