package com.lemnt.promotion.application.dubbo;

import com.lemnt.promotion.client.FailedGroupProofClient;
import com.lemnt.promotion.client.dto.FailedGroupProofDTO;
import com.lemnt.promotion.domain.promotion.gateway.FailedGroupTaskGateway;

import lombok.RequiredArgsConstructor;

import org.apache.dubbo.config.annotation.DubboService;

@DubboService
@RequiredArgsConstructor
public class FailedGroupProofClientImpl implements FailedGroupProofClient {
    private final FailedGroupTaskGateway tasks;

    public FailedGroupProofDTO verify(long recordId, String lease) {
        if (recordId <= 0 || lease == null || lease.length() != 36) return null;
        var v = tasks.verify(recordId, lease);
        return v == null
                ? null
                : new FailedGroupProofDTO(
                        v.recordId(),
                        v.activityId(),
                        v.memberId(),
                        v.orderId(),
                        v.skuId(),
                        v.quantity());
    }
}
