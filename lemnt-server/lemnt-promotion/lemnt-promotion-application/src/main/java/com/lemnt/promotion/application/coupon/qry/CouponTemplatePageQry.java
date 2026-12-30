package com.lemnt.promotion.application.coupon.qry;

public record CouponTemplatePageQry(
        Long templateId, String keyword, String kind, String takeType, Boolean enabled,
        boolean giftEligible, int pageNum, int pageSize) {}
