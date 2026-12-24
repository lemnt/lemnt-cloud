package com.lemnt.promotion.domain.promotion.model;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

/** 管理端活动生命周期：关闭优先，启用时采用 [开始时间, 结束时间)。 不代表库存、每日秒杀时段或用户参与资格。 */
public enum ActivityLifecycle {
    UPCOMING,
    ACTIVE,
    ENDED,
    CLOSED;

    /** 活动表时间精度为毫秒，同一次查询与响应共享此时点。 */
    public static LocalDateTime now() {
        return LocalDateTime.now().truncatedTo(ChronoUnit.MILLIS);
    }

    public static ActivityLifecycle at(
            Integer status, LocalDateTime start, LocalDateTime end, LocalDateTime asOf) {
        if (Integer.valueOf(1).equals(status)) {
            return CLOSED;
        }
        if (!Integer.valueOf(0).equals(status)
                || start == null
                || end == null
                || !end.isAfter(start)) {
            return null;
        }
        if (asOf.isBefore(start)) {
            return UPCOMING;
        }
        return asOf.isBefore(end) ? ACTIVE : ENDED;
    }
}
