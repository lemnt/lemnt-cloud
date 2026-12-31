package com.lemnt.promotion.client;

import com.lemnt.promotion.client.dto.FailedGroupProofDTO;

/** 内部只读：仅接受营销当前有效的单条投递凭据，不能列举或领取任务。 */
public interface FailedGroupProofClient {
    FailedGroupProofDTO verify(long recordId, String lease);
}
