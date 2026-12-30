package com.lemnt.promotion.domain.promotion.gateway;

public interface FailedGroupDispatchGateway {
    String advance(long recordId, String lease);
}
