package com.lemnt.order.client.dto;

import java.io.Serializable;
import java.util.List;
import java.math.BigDecimal;

/**
 * 原订单的资源标识，不包含当前营销规则；status只作校验，不参与冻结资源哈希。
 */
public record OrderPromotionResourcesDTO(
        Long orderId,
        String orderNo,
        Long memberId,
        Long couponId,
        String activityType,
        Long activityId,
        Long activityRecordId,
        Long headId,
        List<Line> lines,
        String status, BigDecimal activityPrice, java.util.Map<Long,Integer> giftCounts)
        implements Serializable {
    public OrderPromotionResourcesDTO(Long orderId, String orderNo, Long memberId, Long couponId,
            String activityType, Long activityId, Long activityRecordId, Long headId,
            List<Line> lines, String status, BigDecimal activityPrice) {
        this(orderId,orderNo,memberId,couponId,activityType,activityId,activityRecordId,headId,lines,status,activityPrice,null);
    }

    /** 兼容存量调用；缺少冻结价时新的拼团冻结必须拒绝。 */
    public OrderPromotionResourcesDTO(Long orderId, String orderNo, Long memberId, Long couponId,
            String activityType, Long activityId, Long activityRecordId, Long headId,
            List<Line> lines, String status) {
        this(orderId, orderNo, memberId, couponId, activityType, activityId, activityRecordId,
                headId, lines, status, null);
    }

    public record Line(Long spuId, Long skuId, int quantity) implements Serializable {}
}
