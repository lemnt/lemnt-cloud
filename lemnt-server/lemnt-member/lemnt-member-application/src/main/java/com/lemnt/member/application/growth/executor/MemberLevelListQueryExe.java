package com.lemnt.member.application.growth.executor;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.member.application.growth.converter.MemberGrowthDTOConverter;
import com.lemnt.member.application.growth.dto.LevelDTO;
import com.lemnt.member.application.growth.qry.LevelListQry;
import com.lemnt.member.domain.growth.gateway.MemberLevelGateway;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.util.List;

/**
 * 查询等级查询执行器。
 */
@Component
@RequiredArgsConstructor
public class MemberLevelListQueryExe {

    private final MemberLevelGateway memberLevelGateway;

    /**
     * 执行查询等级查询。
     */
    public List<LevelDTO> execute(LevelListQry qry) {
        if (qry.name() != null && qry.name().length() > 80) {
            throw new ServiceException("等级名称不能超过80字", 400);
        }
        if (qry.status() != null && qry.status() != 0 && qry.status() != 1) {
            throw new ServiceException("等级状态不合法", 400);
        }
        var name = qry.name() == null || qry.name().isBlank() ? null : qry.name().trim();
        // enabledOnly 是可空 Boolean，直接三目会拆箱出 NPE；未显式要求"仅启用"时按 status 过滤。
        var status = Boolean.TRUE.equals(qry.enabledOnly()) ? Integer.valueOf(1) : qry.status();
        return memberLevelGateway.levels(name, status).stream()
                .map(MemberGrowthDTOConverter::toLevelDTO)
                .toList();
    }
}
