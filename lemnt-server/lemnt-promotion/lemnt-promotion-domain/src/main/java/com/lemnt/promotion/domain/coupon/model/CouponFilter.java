package com.lemnt.promotion.domain.coupon.model;

import java.time.LocalDateTime;

/**
 * 后台持券分页条件。
 */
public record CouponFilter(
        Long memberId, Long templateId, String status, String couponName, LocalDateTime issuedFrom, LocalDateTime issuedBefore, int pageNum, int pageSize) {}
