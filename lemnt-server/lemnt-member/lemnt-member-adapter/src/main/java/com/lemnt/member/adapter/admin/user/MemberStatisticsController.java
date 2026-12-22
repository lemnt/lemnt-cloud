package com.lemnt.member.adapter.admin.user;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.member.adapter.admin.user.converter.MemberStatisticsConverter;
import com.lemnt.member.adapter.admin.user.req.MemberStatisticsReq;
import com.lemnt.member.adapter.admin.user.res.MemberGrowthRes;
import com.lemnt.member.adapter.admin.user.res.MemberStatisticsRes;
import com.lemnt.member.application.user.executor.MemberGrowthQueryExe;
import com.lemnt.member.application.user.executor.MemberStatisticsQueryExe;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 后台会员统计。 */
@Tag(name = "会员统计")
@RestController
@RequestMapping("/member-users/statistics")
@RequiredArgsConstructor
public class MemberStatisticsController {
    private final MemberStatisticsQueryExe query;
    private final MemberGrowthQueryExe growth;

    /** 查询日新增注册人数及当前会员档案分布。 */
    @GetMapping
    @Operation(summary = "会员注册趋势和档案分布")
    @RequiresPermissions("member:user:query")
    public R<MemberStatisticsRes> statistics(@Valid @ModelAttribute MemberStatisticsReq req) {
        return R.ok(
                MemberStatisticsConverter.toRes(
                        query.execute(MemberStatisticsConverter.toQry(req))));
    }

    /** 合并源侧概览与新增对比；活跃按登录时间归期，与新增不可相加。 */
    @GetMapping("/growth")
    @Operation(summary = "会员规模与增长")
    @RequiresPermissions("member:user:query")
    public R<MemberGrowthRes> growthRes(@Valid @ModelAttribute MemberStatisticsReq req) {
        return R.ok(
                MemberStatisticsConverter.toGrowthRes(
                        growth.execute(MemberStatisticsConverter.toQry(req))));
    }
}
