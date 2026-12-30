package com.lemnt.promotion.domain.member.gateway;

import com.lemnt.promotion.domain.member.model.MemberContactLabel;
import com.lemnt.promotion.domain.member.model.MemberSnapshot;

import java.util.List;

/** 会员查询领域网关。 */
public interface MemberLookupGateway {
    /** 查找按编号。 */
    MemberSnapshot findById(Long memberId);

    List<MemberContactLabel> contactLabels(List<Long> ids);

    List<Long> contactNicknameIds(String keyword);
}
