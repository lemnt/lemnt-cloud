package com.lemnt.promotion.domain.promotion.model;

import java.time.LocalDateTime;

/**
 * 砍价活动分页条件。
 */
public record BargainFilter(
        String name,
        Integer status,
        ActivityLifecycle lifecycle,
        LocalDateTime asOf,
        int pageNum,
        int pageSize) {}
