package com.lemnt.promotion.domain.promotion.gateway;

import com.lemnt.promotion.domain.promotion.model.FailedGroupProof;

import java.util.List;

/** 所有写入均限营销库。短租约保护超时抢占，迟到回执不能推进新一轮。 */
public interface FailedGroupTaskGateway {
    List<Long> due();

    int claim(long recordId, String lease);

    FailedGroupProof verify(long recordId, String lease);

    int finish(long recordId, String lease, String state, String result, int delay);

    int failed(long recordId, String lease);
}
