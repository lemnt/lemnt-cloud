package com.lemnt.member.adapter.admin.user.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;

/**
 * 会员规模与增长响应。
 *
 * <p>合并源侧「概览」与「新增对比」两项：新增按创建时间归期、活跃按登录时间归期，
 * 今日新增不受区间影响；上期新增为 0 时增长率为空，前端应显示为无对比数据而非 0%。
 */
@Schema(description = "会员规模与增长")
public record MemberGrowthRes(
        @Schema(description = "当前会员总数") long totalCount,
        @Schema(description = "区间新增会员数") long newCount,
        @Schema(description = "区间活跃会员数") long activeCount,
        @Schema(description = "今日新增会员数") long todayCount,
        @Schema(description = "上一等长区间新增会员数") long previousNewCount,
        @Schema(description = "新增会员环比增长率，百分比刻度；上期为0时为空") Long newCountGrowth)
        implements Serializable {}
