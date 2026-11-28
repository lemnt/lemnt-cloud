package com.lemnt.order.application.order.service;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.order.application.order.qry.TradeStatisticsQry;

import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * 交易统计区间解析与校验。
 *
 * <p>区间左闭右开；跨度上限用于保护实时聚合，避免长区间全表扫描。日期按服务器本地日历展开为
 * 当日零点，与 {@code order_info.create_time} 的无时区 DATETIME 语义一致。
 */
@Component
public class TradeStatisticsRangeService {

    private static final int MAX_DAYS = 366;

    /**
     * 校验并展开为时间边界。
     *
     * @param qry 查询条件
     * @return 起始含、结束不含的时间区间
     */
    public LocalDateTime[] resolve(TradeStatisticsQry qry) {
        if (qry == null || qry.from() == null || qry.until() == null) {
            throw new ServiceException("统计区间不能为空", 400);
        }
        if (!qry.until().isAfter(qry.from())) {
            throw new ServiceException("结束日期必须晚于开始日期", 400);
        }
        if (days(qry.from(), qry.until()) > MAX_DAYS) {
            throw new ServiceException("统计区间不能超过366天", 400);
        }
        return new LocalDateTime[] {qry.from().atStartOfDay(), qry.until().atStartOfDay()};
    }

    /**
     * 上一等长区间，用于环比对比。
     *
     * @param qry 本期查询条件
     * @return 上期时间边界
     */
    public LocalDateTime[] previous(TradeStatisticsQry qry) {
        LocalDateTime[] current = resolve(qry);
        long span = days(qry.from(), qry.until());
        LocalDate previousUntil = qry.from();
        LocalDate previousFrom = previousUntil.minusDays(span);
        return new LocalDateTime[] {previousFrom.atStartOfDay(), previousUntil.atStartOfDay()};
    }

    private long days(LocalDate from, LocalDate until) {
        return until.toEpochDay() - from.toEpochDay();
    }
}
