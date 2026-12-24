package com.lemnt.promotion.application.promotion.qry;

import com.lemnt.promotion.domain.promotion.model.ActivityLifecycle;

/**
 * 拼团活动分页查询。
 */
public record CombinationActivityPageQry(
        String name,
        Integer status,
        ActivityLifecycle lifecycle,
        Long spuId,
        Integer pageNum,
        Integer pageSize) {}
