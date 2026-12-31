package com.lemnt.promotion.application.coupon.service;

import com.lemnt.promotion.domain.coupon.gateway.GiftReceiptGateway;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Component;

/**
 * No third-party effects inside the transaction. Crash before commit retries; after commit an exact
 * replay is a no-op.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class GiftRetryService {
    private final GiftReceiptGateway receipts;
    private final GiftReceiptProcessor processor;

    public int drain(String no, int limit) {
        int processed = 0;
        for (long id : receipts.due(no, limit)) {
            var before = receipts.get(id);
            if (before == null) continue;
            try {
                processor.process(id, null);
                processed++;
            } catch (RuntimeException ex) {
                // This is outside the failed transaction. A concurrent completion cannot be
                // reverted by this CAS.
                receipts.defer(id, before.attempts());
                log.warn("赠券处理暂未完成 receiptId={} cause={}", id, ex.getClass().getSimpleName());
            }
        }
        return processed;
    }
}
