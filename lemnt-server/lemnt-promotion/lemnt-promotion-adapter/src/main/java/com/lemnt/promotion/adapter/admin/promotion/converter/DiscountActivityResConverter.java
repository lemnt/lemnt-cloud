package com.lemnt.promotion.adapter.admin.promotion.converter;

import com.lemnt.promotion.adapter.admin.promotion.res.DiscountActivityDetailRes;
import com.lemnt.promotion.adapter.admin.promotion.res.DiscountActivityOverviewRes;
import com.lemnt.promotion.adapter.admin.promotion.res.DiscountActivityPageRes;
import com.lemnt.promotion.adapter.admin.promotion.res.DiscountProductRes;
import com.lemnt.promotion.application.promotion.dto.DiscountActivityDTO;

/**
 * 活动响应转换。
 */
public final class DiscountActivityResConverter {
    private DiscountActivityResConverter() {}

    public static DiscountActivityDetailRes detail(DiscountActivityDTO v) {
        return new DiscountActivityDetailRes(
                v.id(),
                v.name(),
                v.status(),
                v.lifecycle(),
                v.startTime(),
                v.endTime(),
                v.remark(),
                v.products().stream()
                        .map(
                                p ->
                                        new DiscountProductRes(
                                                p.spuId(),
                                                p.skuId(),
                                                p.discountType(),
                                                p.discountPercent(),
                                                p.discountPrice()))
                        .toList());
    }

    public static DiscountActivityPageRes page(DiscountActivityDTO v) {
        var first = v.products().isEmpty() ? null : v.products().get(0);
        return new DiscountActivityPageRes(
                v.id(),
                v.name(),
                v.status(),
                v.lifecycle(),
                v.startTime(),
                v.endTime(),
                v.remark(),
                new DiscountActivityOverviewRes(
                        v.products().size(),
                        v.products().stream().map(p -> p.spuId()).distinct().count(),
                        first == null ? null : first.discountType(),
                        first == null ? null : first.discountPercent(),
                        first == null ? null : first.discountPrice()));
    }
}
