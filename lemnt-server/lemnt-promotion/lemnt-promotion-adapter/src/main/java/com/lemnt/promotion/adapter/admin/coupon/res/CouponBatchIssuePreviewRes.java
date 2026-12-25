package com.lemnt.promotion.adapter.admin.coupon.res;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "发券确认前的实时模板规则")
public record CouponBatchIssuePreviewRes(
        @Schema(description = "当前模板规则与统计") MallCouponTemplateTemplatesRes template,
        @Schema(description = "用于确认时校验的规则摘要") String templateRuleHash) {}
