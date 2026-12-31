package com.lemnt.promotion.application.coupon.executor;

import com.lemnt.common.domain.model.PageResult;
import com.lemnt.promotion.domain.coupon.gateway.GiftReceiptGateway;
import com.lemnt.promotion.domain.coupon.model.GiftReceipt;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Component
@RequiredArgsConstructor
public class GiftReceiptPageQueryExe {
    private final GiftReceiptGateway receipts;

    @Transactional(readOnly = true)
    public PageResult<GiftReceipt> execute(String no, String state, int page, int size) {
        if (page < 1
                || size < 1
                || size > 100
                || (no != null && !no.matches("[A-Za-z0-9_-]{1,40}"))
                || (state != null
                        && !Set.of("PENDING", "ISSUED", "REVIEW", "REVOKED", "CANCELLED")
                                .contains(state)))
            throw new IllegalArgumentException("赠券分页查询条件不合法");
        return PageResult.of(
                receipts.list(no, state, ((long) page - 1) * size, size),
                receipts.count(no, state));
    }
}
