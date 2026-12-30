package com.lemnt.order.domain.order.gateway;

import com.lemnt.order.domain.order.model.OrderResourcePlan;

import java.util.Map;

/**
 * 营销冻结与结果探测，订单只传保存的原资源标识。
 */
public interface PromotionResourceGateway {
    /** 仅在明确秒杀库存不足时返回 false，通信失败或结果未知仍抛出异常。 */
    boolean lock(OrderResourcePlan plan);

    Long paidRecord(String orderNo);

    /** 真实会员的原订单参与记录与原团已成团；通信异常不得放行履约。 */
    boolean combinationFulfillable(Long memberId, Long activityId, Long orderId, Long recordId);

    /**
     * 支付成功确认券与活动资源消耗。
     */
    void confirm(String orderNo);

    /**
     * 订单关闭释放冻结的券与活动资源。
     */
    void rollback(String orderNo);

    /**
     * 售后完成返还该商品行占用的资源，按售后编号幂等。
     */
    void refund(String orderNo, String afterSaleNo, Long skuId, int quantity, boolean full);

    /**
     * 按原订单冻结的营销事实发放赠送券，被调方以唯一键幂等。
     */
    void giftIssue(Long memberId, String orderNo, Map<Long, Integer> templateCounts);
}
