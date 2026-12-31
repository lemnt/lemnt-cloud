package com.lemnt.promotion.domain.order.model;

import java.io.Serializable;
import java.util.List;
import java.math.BigDecimal;

/**
 * 营销防腐层的原订单资源计划，只读取可信快照。
 */
public record PromotionOrderResources(
        Long orderId,
        String orderNo,
        Long memberId,
        Long couponId,
        String activityType,
        Long activityId,
        Long activityRecordId,
        Long headId,
        List<Line> lines,
        String status, BigDecimal activityPrice, java.util.Map<Long,Integer> giftCounts) {
    public PromotionOrderResources(Long orderId, String orderNo, Long memberId, Long couponId,
            String activityType, Long activityId, Long activityRecordId, Long headId,
            List<Line> lines, String status, BigDecimal activityPrice) {
        this(orderId,orderNo,memberId,couponId,activityType,activityId,activityRecordId,headId,lines,status,activityPrice,null);
    }

    /** 兼容存量调用；缺少冻结价时新的拼团冻结必须拒绝。 */
    public PromotionOrderResources(Long orderId, String orderNo, Long memberId, Long couponId,
            String activityType, Long activityId, Long activityRecordId, Long headId,
            List<Line> lines, String status) {
        this(orderId, orderNo, memberId, couponId, activityType, activityId, activityRecordId,
                headId, lines, status, null);
    }

    public record Line(Long spuId, Long skuId, int quantity) implements Serializable {}
}
