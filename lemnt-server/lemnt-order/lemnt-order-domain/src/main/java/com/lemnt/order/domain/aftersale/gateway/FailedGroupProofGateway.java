package com.lemnt.order.domain.aftersale.gateway;

import com.lemnt.order.domain.aftersale.model.FailedGroupOrderProof;

public interface FailedGroupProofGateway {
    FailedGroupOrderProof verify(long recordId, String lease);
}
