package com.lemnt.promotion.domain.promotion.model;

import java.time.LocalDateTime;

/**
 * 秒杀活动分页条件。
 */
public record SeckillFilter(
        String name,
        Integer status,
        ActivityLifecycle lifecycle,
        LocalDateTime asOf,
        Long configId,
        int pageNum,
        int pageSize) {}
