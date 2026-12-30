package com.lemnt.order.domain.fulfillment.model;

import java.time.LocalDateTime;

/** 履约筛选。memberId 用于会员本人订单或后台精确筛选；commentStatus 区分待评价与已完成。 */
public record FulfillmentFilter(
        String orderNo,
        String status,
        Boolean commentStatus,
        Long memberId,
        int offset,
        int limit,
        Integer deliveryType,
        LocalDateTime createdFrom,
        LocalDateTime createdBefore,
        String trackingNo,
        String receiverName,
        String receiverMobile) {
    public FulfillmentFilter(
            String orderNo,
            String status,
            Boolean commentStatus,
            Long memberId,
            int offset,
            int limit,
            Integer deliveryType,
            LocalDateTime createdFrom,
            LocalDateTime createdBefore) {
        this(
                orderNo,
                status,
                commentStatus,
                memberId,
                offset,
                limit,
                deliveryType,
                createdFrom,
                createdBefore,
                null,
                null,
                null);
    }

    public FulfillmentFilter(
            String orderNo,
            String status,
            Boolean commentStatus,
            Long memberId,
            int offset,
            int limit,
            Integer deliveryType) {
        this(orderNo, status, commentStatus, memberId, offset, limit, deliveryType, null, null);
    }

    /** 兼容未区分配送方式的既有查询。 */
    public FulfillmentFilter(
            String orderNo,
            String status,
            Boolean commentStatus,
            Long memberId,
            int offset,
            int limit) {
        this(orderNo, status, commentStatus, memberId, offset, limit, null);
    }
}
