package com.lemnt.member.application.user.executor;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.common.domain.model.PageResult;
import com.lemnt.member.application.user.converter.MemberUserDTOConverter;
import com.lemnt.member.application.user.dto.MemberDTO;
import com.lemnt.member.application.user.qry.MemberPageQry;
import com.lemnt.member.domain.shared.model.MemberRules;
import com.lemnt.member.domain.user.gateway.MemberUserGateway;
import com.lemnt.member.domain.user.model.MemberPageFilter;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.util.List;

/** 查询会员资料分页查询执行器。 */
@Component
@RequiredArgsConstructor
public class MemberPageQueryExe {

    private final MemberUserGateway memberUserGateway;

    /** 执行查询会员资料分页查询。 */
    public PageResult<MemberDTO> execute(MemberPageQry qry) {
        MemberRules.page(qry.pageNum(), qry.pageSize());
        if (qry.memberId() != null) MemberRules.id(qry.memberId());
        if (qry.sex() != null && !List.of(0, 1, 2).contains(qry.sex()))
            throw new ServiceException("会员性别筛选不合法", 400);
        if (qry.status() != null && !List.of(0, 1).contains(qry.status()))
            throw new ServiceException("会员状态筛选不合法", 400);
        if (qry.levelId() != null) MemberRules.id(qry.levelId());
        if (qry.groupId() != null) MemberRules.id(qry.groupId());
        var tags = qry.tagIds() == null ? List.<Long>of() : qry.tagIds();
        tags.forEach(MemberRules::id);
        if ((qry.loginStartTime() != null
                        && qry.loginEndTime() != null
                        && qry.loginStartTime().isAfter(qry.loginEndTime()))
                || (qry.createStartTime() != null
                        && qry.createEndTime() != null
                        && qry.createStartTime().isAfter(qry.createEndTime()))) {
            throw new ServiceException("开始时间不能晚于结束时间", 400);
        }
        var filter =
                new MemberPageFilter(
                        MemberRules.optional(qry.mobile(), 24),
                        MemberRules.optional(qry.email(), 254),
                        MemberRules.optional(qry.nickname(), 80),
                        qry.levelId(),
                        qry.groupId(),
                        tags.stream().distinct().toList(),
                        qry.loginStartTime(),
                        qry.loginEndTime(),
                        qry.createStartTime(),
                        qry.createEndTime(),
                        qry.memberId(),
                        qry.sex(),
                        qry.status(),
                        (qry.pageNum() - 1) * qry.pageSize(),
                        qry.pageSize());
        return new PageResult<>(
                memberUserGateway.findPage(filter).stream()
                        .map(MemberUserDTOConverter::toMemberDTO)
                        .toList(),
                memberUserGateway.count(filter));
    }
}
