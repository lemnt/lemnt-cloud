package com.lemnt.promotion.infrastructure.promotion.gateway;

import com.lemnt.promotion.domain.promotion.model.ActivityLifecycle;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.support.SFunction;

import java.time.LocalDateTime;

/** 在分页/总数 SQL 上附加生命周期条件，而不是分页后过滤。 */
final class ActivityLifecycleQuery {
    private ActivityLifecycleQuery() {}

    static <T> LambdaQueryWrapper<T> apply(
            LambdaQueryWrapper<T> query,
            ActivityLifecycle lifecycle,
            LocalDateTime asOf,
            SFunction<T, Integer> status,
            SFunction<T, LocalDateTime> start,
            SFunction<T, LocalDateTime> end) {
        if (lifecycle == null) {
            return query;
        }
        if (lifecycle != ActivityLifecycle.CLOSED) {
            // 四种限时活动的实体字段相同，防止旧库非法时间进入已分类队列。
            query.isNotNull(start).isNotNull(end).apply("end_time > start_time");
        }
        return switch (lifecycle) {
            case UPCOMING -> query.eq(status, 0).gt(start, asOf);
            case ACTIVE -> query.eq(status, 0).le(start, asOf).gt(end, asOf);
            case ENDED -> query.eq(status, 0).le(end, asOf);
            case CLOSED -> query.eq(status, 1);
        };
    }
}
