package com.lemnt.promotion.application.dubbo;

import com.lemnt.promotion.application.promotion.service.PromotionResourceService;
import com.lemnt.promotion.application.promotion.service.RewardGiftService;
import com.lemnt.promotion.client.PromotionLockClient;
import com.lemnt.promotion.client.bo.PromotionGiftBo;
import com.lemnt.promotion.client.bo.PromotionLockBo;
import com.lemnt.promotion.client.dto.PromotionLockDTO;

import org.apache.dubbo.config.annotation.DubboService;

import lombok.RequiredArgsConstructor;

/**
 * RPC只转交本地幂等资源编排，不跨库写订单。
 */
@DubboService
@RequiredArgsConstructor
public class PromotionLockClientImpl implements PromotionLockClient {
    private final PromotionResourceService service;
    private final RewardGiftService gifts;

    public boolean combinationFulfillable(Long memberId, Long activityId, Long orderId, Long recordId) {
        return service.combinationFulfillable(memberId, activityId, orderId, recordId);
    }

    @Override
    public boolean refundApplied(String no) {
        return service.refundApplied(no);
    }

    /** 仅查询原订单对应的参团记录，不影响同一会员后来重开的团。 */
    @Override
    public boolean combinationReleased(Long memberId, Long activityId, Long orderId) {
        return service.combinationReleased(memberId, activityId, orderId);
    }

    public PromotionLockDTO lock(PromotionLockBo value) {
        return service.lock(value);
    }

    public PromotionLockDTO confirm(String no) {
        return service.confirm(no);
    }

    public void rollback(String no) {
        service.rollback(no);
    }

    public PromotionLockDTO query(String no) {
        return service.query(no);
    }

    @Override
    public void refund(String orderNo, String afterSaleNo, Long skuId, int quantity, boolean full) {
        service.refund(orderNo, afterSaleNo, skuId, quantity, full);
    }

    @Override
    public void issueGifts(PromotionGiftBo input) {
        if (input == null) throw new IllegalArgumentException("赠送券请求不能为空");
        gifts.issuePaid(input.memberId(), input.orderNo(), input.templateCounts());
    }
}
