package com.lemnt.member.adapter.admin.growth;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.member.adapter.admin.growth.converter.MemberGrowthResConverter;
import com.lemnt.member.adapter.admin.growth.converter.MemberReqConverter;
import com.lemnt.member.adapter.admin.growth.req.MemberRecordSigninRecordsReq;
import com.lemnt.member.adapter.admin.growth.res.MemberRecordSigninRecordsRes;
import com.lemnt.member.application.growth.executor.MemberSignRecordAllPageQueryExe;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 签到记录接口。
 */
@Tag(name = "签到记录")
@RestController
@RequestMapping("/member/admin")
@RequiredArgsConstructor
public class MemberSignRecordController {

    private final MemberSignRecordAllPageQueryExe memberSignRecordAllPageQueryExe;

    @GetMapping("/signin-records")
    @Operation(summary = "signin-records分页")
    @RequiresPermissions("member:signin:query")
    public R<MemberRecordSigninRecordsRes> signinRecords(
            @Valid @ModelAttribute MemberRecordSigninRecordsReq req) {
        var page =
                memberSignRecordAllPageQueryExe.execute(
                        MemberReqConverter.toSignRecordPageQry(req));
        return R.page(
                page.getRecords().stream()
                        .map(MemberGrowthResConverter::toMemberRecordSigninRecordsRes)
                        .toList(),
                page.getTotal());
    }
}
