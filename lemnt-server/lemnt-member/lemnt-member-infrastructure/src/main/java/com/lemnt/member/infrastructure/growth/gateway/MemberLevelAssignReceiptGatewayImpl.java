package com.lemnt.member.infrastructure.growth.gateway;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.lemnt.member.domain.growth.gateway.MemberLevelAssignReceiptGateway;
import com.lemnt.member.infrastructure.growth.dataobject.LevelAssignReceiptDO;
import com.lemnt.member.infrastructure.growth.mapper.MemberLevelAssignReceiptMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** 等级命令回执随等级操作同事务提交。 */
@Component
@RequiredArgsConstructor
public class MemberLevelAssignReceiptGatewayImpl implements MemberLevelAssignReceiptGateway {

    private final MemberLevelAssignReceiptMapper mapper;

    @Override
    public String findAudit(Long memberId, String requestNo) {
        var row =
                mapper.selectOne(
                        Wrappers.<LevelAssignReceiptDO>lambdaQuery()
                                .eq(LevelAssignReceiptDO::getUserId, memberId)
                                .eq(LevelAssignReceiptDO::getRequestNo, requestNo));
        return row == null ? null : row.getAudit();
    }

    @Override
    public void record(Long memberId, String requestNo, String audit) {
        mapper.insert(
                new LevelAssignReceiptDO()
                        .setUserId(memberId)
                        .setRequestNo(requestNo)
                        .setAudit(audit));
    }
}
