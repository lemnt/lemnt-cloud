package com.lemnt.member.application.growth.executor;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.common.domain.model.PageResult;
import com.lemnt.member.application.growth.converter.MemberGrowthDTOConverter;
import com.lemnt.member.application.growth.dto.AssetRecordDTO;
import com.lemnt.member.application.growth.qry.AssetRecordPageQry;
import com.lemnt.member.domain.growth.gateway.MemberExperienceRecordGateway;
import com.lemnt.member.domain.growth.gateway.MemberPointRecordGateway;
import com.lemnt.member.domain.growth.model.AssetRecordPageFilter;
import com.lemnt.member.domain.shared.model.MemberRules;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.util.Set;

/**
 * 查询会员资产记录分页查询执行器。
 */
@Component
@RequiredArgsConstructor
public class MemberAssetRecordPageQueryExe {

    private final MemberPointRecordGateway pointRecords;
    private final MemberExperienceRecordGateway experienceRecords;

    /**
     * 执行查询会员资产记录分页查询。
     */
    public PageResult<AssetRecordDTO> execute(AssetRecordPageQry qry) {
        MemberRules.id(qry.memberId());
        MemberRules.page(qry.pageNum(), qry.pageSize());
        if (!Set.of("POINT", "EXPERIENCE").contains(qry.assetType())) {
            throw new ServiceException("资产类型不合法", 400);
        }
        if (!"POINT".equals(qry.assetType())
                && (qry.addStatus() != null || qry.startTime() != null || qry.endTime() != null)) {
            throw new ServiceException("积分筛选不能用于其他资产", 400);
        }
        if (qry.startTime() != null
                && qry.endTime() != null
                && qry.startTime().isAfter(qry.endTime())) {
            throw new ServiceException("开始时间不能晚于结束时间", 400);
        }
        var filter =
                new AssetRecordPageFilter(
                        qry.memberId(),
                        qry.assetType(),
                        (qry.pageNum() - 1) * qry.pageSize(),
                        qry.pageSize(),
                        null,
                        null,
                        null,
                        null,
                        null,
                        null,
                        qry.startTime(),
                        qry.endTime(),
                        qry.addStatus());
        var records =
                "POINT".equals(qry.assetType())
                        ? pointRecords.page(filter)
                        : experienceRecords.page(filter);
        var total =
                "POINT".equals(qry.assetType())
                        ? pointRecords.count(filter)
                        : experienceRecords.count(filter);
        return new PageResult<>(
                records.stream().map(MemberGrowthDTOConverter::toAssetRecordDTO).toList(), total);
    }
}
