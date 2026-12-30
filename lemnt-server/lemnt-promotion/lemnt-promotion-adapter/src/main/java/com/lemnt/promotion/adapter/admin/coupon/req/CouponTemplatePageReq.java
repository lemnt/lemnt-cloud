package com.lemnt.promotion.adapter.admin.coupon.req;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

@Schema(description = "后台优惠券模板服务端分页")
public record CouponTemplatePageReq(
        @Positive Long templateId,
        @Size(max = 100) String keyword,
        @Pattern(regexp = "FIXED|PERCENT") String kind,
        @Pattern(regexp = "USER|ADMIN|REGISTER") String takeType,
        Boolean enabled,
        Boolean giftEligible,
        @NotNull @Min(1) @Max(1000000) Integer pageNum,
        @Min(1) @Max(100) Integer pageSize) {}
