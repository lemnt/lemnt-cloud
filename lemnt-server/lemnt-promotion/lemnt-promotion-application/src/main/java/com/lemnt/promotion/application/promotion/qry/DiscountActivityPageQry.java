package com.lemnt.promotion.application.promotion.qry;

import com.lemnt.promotion.domain.promotion.model.ActivityLifecycle;

/**
 * 活动分页查询。
 */
public record DiscountActivityPageQry(
        String name, Integer status, ActivityLifecycle lifecycle, int pageNum, int pageSize) {}
