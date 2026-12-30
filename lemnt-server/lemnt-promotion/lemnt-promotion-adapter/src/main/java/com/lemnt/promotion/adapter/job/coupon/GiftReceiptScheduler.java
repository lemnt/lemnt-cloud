package com.lemnt.promotion.adapter.job.coupon;

import com.lemnt.promotion.application.coupon.service.GiftRetryService;
import com.xxl.job.core.handler.annotation.XxlJob;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class GiftReceiptScheduler {
    private final GiftRetryService retries;

    @XxlJob("promotionReconcileRewardGifts")
    public void process() {
        retries.drain(null, 100);
    }
}
