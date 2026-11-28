package com.lemnt.member.application.user.dto;

import java.io.Serializable;

/**
 * 会员规模与增长输出。
 *
 * @param totalCount 当前会员总数
 * @param newCount 区间新增会员数
 * @param activeCount 区间活跃会员数，按登录时间归期
 * @param todayCount 今日新增会员数，不受区间影响
 * @param previousNewCount 上一等长区间新增会员数，用于环比
 * @param newCountGrowth 新增会员环比增长率，百分比刻度；上期为0时为空
 */
public record MemberGrowthDTO(
        long totalCount,
        long newCount,
        long activeCount,
        long todayCount,
        long previousNewCount,
        Long newCountGrowth)
        implements Serializable {}
