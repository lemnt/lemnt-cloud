package com.lemnt.member.adapter.admin.growth;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.member.adapter.admin.growth.converter.MemberGrowthReqConverter;
import com.lemnt.member.adapter.admin.growth.converter.MemberGrowthResConverter;
import com.lemnt.member.adapter.admin.growth.res.MemberUserSignsRes;
import com.lemnt.member.adapter.admin.user.req.MemberUserSignsReq;
import com.lemnt.member.application.growth.executor.MemberSignRecordPageQueryExe;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/**
 * 会员签到记录接口。
 */
@Tag(name = "会员签到记录")
@RestController
@RequestMapping("/member-users")
@RequiredArgsConstructor
public class MemberUserSignRecordController {

    private final MemberSignRecordPageQueryExe memberSignRecordPageQueryExe;

    @GetMapping("/{id}/signin-records")
    @Operation(summary = "会员签到记录分页")
    @RequiresPermissions("member:sign-in-record:query")
    public R<MemberUserSignsRes> signs(
            @PathVariable Long id, @Valid @ModelAttribute MemberUserSignsReq req) {
        var page = memberSignRecordPageQueryExe.execute(MemberGrowthReqConverter.signs(id, req));
        return R.page(
                page.getRecords().stream()
                        .map(MemberGrowthResConverter::toMemberUserSignsRes)
                        .toList(),
                page.getTotal());
    }
}
