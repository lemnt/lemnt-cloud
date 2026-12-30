package com.lemnt.order.application.fulfillment.service;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.order.domain.order.gateway.PromotionResourceGateway;
import com.lemnt.order.domain.order.model.TradeOrder;
import com.lemnt.order.domain.promotion.gateway.PromotionOrderGateway;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** 参团付款不等于成团。发货与门店核销共用的写入门槛，不持久化可能过时的营销状态。 */
@Component
@RequiredArgsConstructor
public class CombinationFulfillmentGuard {
    private final PromotionOrderGateway activities;
    private final PromotionResourceGateway promotions;

    public void requireReady(TradeOrder order) {
        var activity = activities.findByOrderNo(order.orderNo());
        if (activity == null || !"COMBINATION".equals(activity.activityType())) return;
        if (!"PAID".equals(activity.status()) || !Objects.equals(activity.memberId(), order.memberId())
                || !positive(order.id()) || !positive(order.memberId()) || !positive(activity.activityId())
                || !positive(activity.activityRecordId())) {
            throw new ServiceException("拼团参与事实不完整，不能发货或核销，请先核对订单", 409);
        }
        if (!promotions.combinationFulfillable(order.memberId(), activity.activityId(),
                order.id(), activity.activityRecordId())) {
            throw new ServiceException("拼团尚未确认成功，不能发货或核销", 409);
        }
    }

    private static boolean positive(Long id) {
        return id != null && id > 0;
    }
}
