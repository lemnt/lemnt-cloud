package com.lemnt.member.adapter.admin.user;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.member.adapter.admin.user.converter.MemberUserReqConverter;
import com.lemnt.member.adapter.admin.user.converter.MemberUserResConverter;
import com.lemnt.member.adapter.admin.user.req.MemberBriefReq;
import com.lemnt.member.adapter.admin.user.req.MemberProfileUpdateReq;
import com.lemnt.member.adapter.admin.user.req.MemberUserPageReq;
import com.lemnt.member.adapter.admin.user.res.MemberBriefRes;
import com.lemnt.member.adapter.admin.user.res.MemberUserDetailRes;
import com.lemnt.member.adapter.admin.user.res.MemberUserPageRes;
import com.lemnt.member.application.user.executor.MemberBriefQueryExe;
import com.lemnt.member.application.user.executor.MemberUserDetailQueryExe;
import com.lemnt.member.application.user.executor.MemberUserPageQueryExe;
import com.lemnt.member.application.user.executor.MemberUserUpdateCmdExe;
import com.lemnt.member.application.user.qry.MemberDetailQry;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.*;

import java.util.List;

/** 会员档案接口。 */
@Tag(name = "会员档案")
@RestController
@RequestMapping("/member-users")
@RequiredArgsConstructor
public class MemberUserController {

    private final MemberUserDetailQueryExe memberDetailQueryExe;
    private final MemberUserUpdateCmdExe memberUpdateCmdExe;
    private final MemberUserPageQueryExe memberPageQueryExe;
    private final MemberBriefQueryExe memberBriefQueryExe;

    @GetMapping
    @Operation(summary = "会员分页，手机号精确筛选")
    @RequiresPermissions("member:user:query")
    public R<MemberUserPageRes> page(@Valid @ModelAttribute MemberUserPageReq req) {
        var page = memberPageQueryExe.execute(MemberUserReqConverter.profiles(req));
        return R.page(
                page.getRecords().stream()
                        .map(MemberUserResConverter::toMemberUserPageRes)
                        .toList(),
                page.getTotal());
    }

    @GetMapping("/briefs")
    @Operation(summary = "批量读取关联列表会员摘要（不返回手机号和资产）")
    @RequiresPermissions("member:user:query")
    public R<List<MemberBriefRes>> briefs(@Valid @ModelAttribute MemberBriefReq req) {
        return R.ok(
                memberBriefQueryExe.execute(req.ids()).stream()
                        .map(v -> new MemberBriefRes(v.id(), v.nickname(), v.avatar()))
                        .toList());
    }

    @GetMapping("/{id}")
    @Operation(summary = "会员详情")
    @RequiresPermissions("member:user:query")
    public R<MemberUserDetailRes> detail(@PathVariable Long id) {
        return R.ok(
                MemberUserResConverter.toMemberUserDetailRes(
                        memberDetailQueryExe.execute(new MemberDetailQry(id))));
    }

    @PutMapping("/{id}")
    @Operation(summary = "后台更新资料和状态，校验会员状态")
    @RequiresPermissions("member:user:update")
    public R<Boolean> update(
            @PathVariable Long id, @Valid @RequestBody MemberProfileUpdateReq req) {
        return R.ok(memberUpdateCmdExe.execute(MemberUserReqConverter.profile(id, req)));
    }
}
