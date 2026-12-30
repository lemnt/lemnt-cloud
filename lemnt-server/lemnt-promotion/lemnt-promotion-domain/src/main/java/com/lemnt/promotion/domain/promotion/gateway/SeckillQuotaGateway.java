package com.lemnt.promotion.domain.promotion.gateway;

/** 每个订单的累计秒杀购买额度；调用方持活动行锁及订单资源锁。 */
public interface SeckillQuotaGateway {
    /** 新活动或完成历史对账的活动才允许冻结。 */
    boolean ready(Long activityId);

    void markReady(Long activityId);

    long used(Long activityId, Long memberId);
    void reserve(String orderNo, Long activityId, Long memberId, int quantity);
    void release(String orderNo, Long activityId, Long memberId);
}
