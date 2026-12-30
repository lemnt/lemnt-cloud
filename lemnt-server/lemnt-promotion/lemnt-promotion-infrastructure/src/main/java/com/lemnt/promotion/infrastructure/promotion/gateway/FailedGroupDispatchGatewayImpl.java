package com.lemnt.promotion.infrastructure.promotion.gateway;

import com.lemnt.order.client.FailedGroupOrderClient;
import com.lemnt.promotion.domain.promotion.gateway.FailedGroupDispatchGateway;

import org.apache.dubbo.config.annotation.DubboReference;
import org.springframework.stereotype.Component;

@Component
public class FailedGroupDispatchGatewayImpl implements FailedGroupDispatchGateway {
    @DubboReference(check = false, timeout = 15000, retries = 0)
    private FailedGroupOrderClient orders;

    public String advance(long recordId, String lease) {
        return orders.advance(recordId, lease);
    }
}
