package com.lemnt.order.domain.aftersale.model;

public record FailedGroupOrderProof(
        long recordId, long activityId, long memberId, long orderId, long skuId, int quantity) {}
