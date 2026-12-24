package com.lemnt.promotion.application.promotion.qry;

import com.lemnt.promotion.domain.promotion.model.ActivityLifecycle;

/**
 * 砍价活动分页查询。
 */
public record BargainActivityPageQry(
        String name,
        Integer status,
        ActivityLifecycle lifecycle,
        Integer pageNum,
        Integer pageSize) {}
