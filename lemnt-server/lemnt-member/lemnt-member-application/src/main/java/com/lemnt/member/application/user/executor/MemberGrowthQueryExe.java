package com.lemnt.member.application.user.executor;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.member.application.user.dto.MemberGrowthDTO;
import com.lemnt.member.application.user.qry.MemberStatisticsQry;
import com.lemnt.member.domain.user.gateway.MemberUserGateway;
import com.lemnt.member.domain.user.model.MemberPageFilter;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * 会员规模与增长查询，复用列表筛选条件计数，不新增聚合 SQL。
 *
 * <p>新增按 {@code create_time} 归期、活跃按 {@code login_date} 归期，两者区间一致但含义不同， 不可相加。环比取上一等长区间；上期为 0 时增长率返回
 * null，避免把"无数据"显示成"零增长"。
 */
@Component
@RequiredArgsConstructor
public class MemberGrowthQueryExe {

    private final MemberUserGateway memberUserGateway;

    /**
     * 查询区间会员规模、新增、活跃与环比。
     *
     * @param qry 起止日期，均包含
     * @return 增长统计
     */
    @Transactional(readOnly = true)
    public MemberGrowthDTO execute(MemberStatisticsQry qry) {
        if (qry == null || qry.from() == null || qry.to() == null) {
            throw new ServiceException("统计区间不能为空", 400);
        }
        LocalDate from = qry.from();
        LocalDate to = qry.to();
        if (to.isBefore(from) || ChronoUnit.DAYS.between(from, to) >= 366) {
            throw new ServiceException("请选择不超过366天的统计日期范围", 400);
        }
        LocalDate until = to.plusDays(1);
        LocalDate previousFrom =
                until.minusDays(1).minusDays(until.toEpochDay() - from.toEpochDay());
        LocalDate today = LocalDate.now();

        long total = memberUserGateway.count(filter(null, null, null, null));
        long newCount =
                memberUserGateway.count(
                        filter(from.atStartOfDay(), until.atStartOfDay(), null, null));
        long activeCount =
                memberUserGateway.count(
                        filter(null, null, from.atStartOfDay(), until.atStartOfDay()));
        long todayCount =
                memberUserGateway.count(
                        filter(today.atStartOfDay(), today.plusDays(1).atStartOfDay(), null, null));
        long previousNew =
                memberUserGateway.count(
                        filter(previousFrom.atStartOfDay(), from.atStartOfDay(), null, null));

        return new MemberGrowthDTO(
                total,
                newCount,
                activeCount,
                todayCount,
                previousNew,
                previousNew == 0 ? null : (newCount - previousNew) * 100 / previousNew);
    }

    /** 构造仅含时间区间的计数条件，其余筛选维度一律放开。 */
    private MemberPageFilter filter(
            LocalDateTime createFrom,
            LocalDateTime createUntil,
            LocalDateTime loginFrom,
            LocalDateTime loginUntil) {
        return new MemberPageFilter(
                null,
                null,
                null,
                null,
                null,
                List.of(),
                loginFrom,
                loginUntil,
                createFrom,
                createUntil,
                null,
                null,
                null,
                0,
                0);
    }
}
