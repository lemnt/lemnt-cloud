package com.lemnt.order.domain.order.model;

import java.util.List;
import java.math.BigDecimal;

/**
 * 原订单资源标识，拼团生成的参与记录不属于创建时资源指纹。
 */
public record OrderResourcePlan(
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
    public OrderResourcePlan(Long orderId, String orderNo, Long memberId, Long couponId,
            String activityType, Long activityId, Long activityRecordId, Long headId,
            List<Line> lines, String status, BigDecimal activityPrice) {
        this(orderId,orderNo,memberId,couponId,activityType,activityId,activityRecordId,headId,lines,status,activityPrice,null);
    }

    /** 兼容存量调用；缺少冻结价时新的拼团冻结必须拒绝。 */
    public OrderResourcePlan(Long orderId, String orderNo, Long memberId, Long couponId,
            String activityType, Long activityId, Long activityRecordId, Long headId,
            List<Line> lines, String status) {
        this(orderId, orderNo, memberId, couponId, activityType, activityId, activityRecordId,
                headId, lines, status, null);
    }

    public record Line(Long spuId, Long skuId, int quantity) {}
}
