package com.lemnt.member.application.user.executor;

import com.lemnt.member.application.user.dto.MemberBriefDTO;
import com.lemnt.member.domain.user.gateway.MemberUserGateway;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
public class MemberBriefQueryExe {
    private final MemberUserGateway members;

    public List<MemberBriefDTO> execute(List<Long> ids) {
        if (ids == null
                || ids.isEmpty()
                || ids.size() > 100
                || ids.stream().anyMatch(id -> id == null || id <= 0)) {
            throw new IllegalArgumentException("会员编号列表须包含1至100个有效编号");
        }
        return members.briefs(ids.stream().distinct().toList()).stream()
                .map(v -> new MemberBriefDTO(v.id(), v.nickname(), v.avatar()))
                .toList();
    }
}
