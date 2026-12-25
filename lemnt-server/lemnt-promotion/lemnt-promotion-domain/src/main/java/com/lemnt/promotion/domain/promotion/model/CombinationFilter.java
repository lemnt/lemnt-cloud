package com.lemnt.promotion.domain.promotion.model;

import java.time.LocalDateTime;

/**
 * 拼团活动分页条件。
 */
public record CombinationFilter(
        String name,
        Integer status,
        ActivityLifecycle lifecycle,
        LocalDateTime asOf,
        Long spuId,
        int pageNum,
        int pageSize) {}
