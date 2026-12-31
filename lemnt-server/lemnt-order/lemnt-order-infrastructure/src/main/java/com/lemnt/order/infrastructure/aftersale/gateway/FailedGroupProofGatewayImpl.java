package com.lemnt.order.infrastructure.aftersale.gateway;

import com.lemnt.order.domain.aftersale.gateway.FailedGroupProofGateway;
import com.lemnt.order.domain.aftersale.model.FailedGroupOrderProof;
import com.lemnt.promotion.client.FailedGroupProofClient;

import org.apache.dubbo.config.annotation.DubboReference;
import org.springframework.stereotype.Component;

@Component
public class FailedGroupProofGatewayImpl implements FailedGroupProofGateway {
    @DubboReference(check = false, timeout = 5000, retries = 0)
    private FailedGroupProofClient source;

    public FailedGroupOrderProof verify(long recordId, String lease) {
        var p = source.verify(recordId, lease);
        return p == null
                ? null
                : new FailedGroupOrderProof(
                        p.recordId(),
                        p.activityId(),
                        p.memberId(),
                        p.orderId(),
                        p.skuId(),
                        p.quantity());
    }
}
