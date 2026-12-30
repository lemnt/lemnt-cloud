package com.lemnt.promotion.domain.coupon.model;

/** 模板业务目录：分页、精确编号、字面关键词及可发放条件。 */
public record CouponTemplateFilter(
        Long templateId, String keyword, String kind, String takeType, Boolean enabled,
        boolean giftEligible, int pageNum, int pageSize) {}
