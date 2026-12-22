package com.lemnt.member.adapter.admin.growth;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.member.adapter.admin.growth.converter.MemberGrowthResConverter;
import com.lemnt.member.adapter.admin.growth.converter.MemberReqConverter;
import com.lemnt.member.adapter.admin.growth.req.MemberRecordExperienceRecordsReq;
import com.lemnt.member.adapter.admin.growth.res.MemberRecordExperienceRecordsDetailRes;
import com.lemnt.member.adapter.admin.growth.res.MemberRecordExperienceRecordsRes;
import com.lemnt.member.application.growth.executor.MemberAssetRecordDetailQueryExe;
import com.lemnt.member.application.growth.executor.MemberExperienceRecordAllPageQueryExe;
import com.lemnt.member.application.growth.qry.AssetRecordDetailQry;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/**
 * 经验流水接口。
 */
@Tag(name = "经验流水")
@RestController
@RequestMapping("/member/admin")
@RequiredArgsConstructor
public class MemberExperienceRecordController {

    private final MemberExperienceRecordAllPageQueryExe memberExperienceRecordAllPageQueryExe;
    private final MemberAssetRecordDetailQueryExe memberAssetRecordDetailQueryExe;

    @GetMapping("/experience-records")
    @Operation(summary = "经验流水分页")
    @RequiresPermissions("member:experience:query")
    public R<MemberRecordExperienceRecordsRes> experienceRecords(
            @Valid @ModelAttribute MemberRecordExperienceRecordsReq req) {
        var page =
                memberExperienceRecordAllPageQueryExe.execute(
                        MemberReqConverter.toExperiencePageQry(req));
        return R.page(
                page.getRecords().stream()
                        .map(MemberGrowthResConverter::toMemberRecordExperienceRecordsRes)
                        .toList(),
                page.getTotal());
    }

    @GetMapping("/experience-records/{id}")
    @Operation(summary = "experience-records详情")
    @RequiresPermissions("member:experience:query")
    public R<MemberRecordExperienceRecordsDetailRes> experienceRecordsDetail(
            @PathVariable Long id) {
        return R.ok(
                MemberGrowthResConverter.toMemberRecordExperienceRecordsDetailRes(
                        memberAssetRecordDetailQueryExe.execute(
                                new AssetRecordDetailQry("EXPERIENCE", id))));
    }
}
