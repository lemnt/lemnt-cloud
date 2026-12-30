package com.lemnt.promotion.client.dto;

import java.io.Serializable;

public record FailedGroupProofDTO(
        long recordId, long activityId, long memberId, long orderId, long skuId, int quantity)
        implements Serializable {}
