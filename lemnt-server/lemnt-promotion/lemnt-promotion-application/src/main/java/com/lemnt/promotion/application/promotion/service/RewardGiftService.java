package com.lemnt.promotion.application.promotion.service;

import com.lemnt.promotion.application.coupon.service.GiftRetryService;
import com.lemnt.promotion.domain.settlement.model.SettlementOrder;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

import java.util.Map;

/** Paid event replay reconciles only the original order's immutable template/count snapshot. */
@Component
@RequiredArgsConstructor
public class RewardGiftService {
    private final PromotionResourceService resources;
    private final GiftRetryService retries;

    public void issuePaid(SettlementOrder order) {
        issuePaid(order.memberId(), order.orderNo(), order.giveCouponTemplateCounts());
    }

    public void issuePaid(Long memberId, String no, Map<Long, Integer> gifts) {
        if (gifts == null || gifts.isEmpty())
            return; // New confirmed orders register before this legacy callback.
        resources.verifyPaidGifts(memberId, no, gifts);
        retries.drain(
                no, 32); // Remaining rows are durable; XXL and manual retry use the same processor.
    }
}
