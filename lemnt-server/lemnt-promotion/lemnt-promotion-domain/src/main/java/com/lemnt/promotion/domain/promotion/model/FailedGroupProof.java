package com.lemnt.promotion.domain.promotion.model;

public record FailedGroupProof(
        long recordId, long activityId, long memberId, long orderId, long skuId, int quantity) {}
