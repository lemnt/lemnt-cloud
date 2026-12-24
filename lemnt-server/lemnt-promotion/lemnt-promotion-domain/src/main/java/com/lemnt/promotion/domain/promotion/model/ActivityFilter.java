package com.lemnt.promotion.domain.promotion.model;

import java.time.LocalDateTime;

/**
 * 活动分页条件。
 */
public record ActivityFilter(
        String name,
        Integer status,
        ActivityLifecycle lifecycle,
        LocalDateTime asOf,
        int pageNum,
        int pageSize) {}
