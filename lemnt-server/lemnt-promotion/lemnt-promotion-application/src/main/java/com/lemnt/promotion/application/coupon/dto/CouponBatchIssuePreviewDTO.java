package com.lemnt.promotion.application.coupon.dto;

import java.io.Serializable;

public record CouponBatchIssuePreviewDTO(CouponTemplateDTO template, String templateRuleHash)
        implements Serializable {}
