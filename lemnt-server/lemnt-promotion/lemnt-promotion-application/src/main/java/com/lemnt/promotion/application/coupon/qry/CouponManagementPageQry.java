package com.lemnt.promotion.application.coupon.qry;

import java.io.Serializable;
import java.time.LocalDate;

/**
 * 后台持券查询输入。
 */
public record CouponManagementPageQry(
        Long memberId, Long templateId, String status, String couponName, LocalDate issuedFrom, LocalDate issuedThrough, int pageNum, int pageSize)
        implements Serializable {}
