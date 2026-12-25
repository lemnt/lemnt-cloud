package com.lemnt.promotion.adapter.admin.promotion.converter;

import com.lemnt.promotion.adapter.admin.promotion.res.RewardActivityDetailRes;
import com.lemnt.promotion.adapter.admin.promotion.res.RewardActivityOverviewRes;
import com.lemnt.promotion.adapter.admin.promotion.res.RewardActivityPageRes;
import com.lemnt.promotion.adapter.admin.promotion.res.RewardRuleRes;
import com.lemnt.promotion.application.promotion.dto.RewardActivityDTO;

/**
 * 活动响应转换。
 */
public final class RewardActivityResConverter {
    private RewardActivityResConverter() {}

    public static RewardActivityDetailRes detail(RewardActivityDTO v) {
        return new RewardActivityDetailRes(
                v.id(),
                v.name(),
                v.status(),
                v.lifecycle(),
                v.startTime(),
                v.endTime(),
                v.remark(),
                v.conditionType(),
                v.productScope(),
                v.productScopeValues(),
                v.rules().stream()
                        .map(
                                r ->
                                        new RewardRuleRes(
                                                r.limit(),
                                                r.discountPrice(),
                                                r.freeDelivery(),
                                                r.point(),
                                                r.giveCouponTemplateCounts()))
                        .toList());
    }

    public static RewardActivityPageRes page(RewardActivityDTO v) {
        var first = v.rules().isEmpty() ? null : v.rules().get(0);
        return new RewardActivityPageRes(
                v.id(),
                v.name(),
                v.status(),
                v.lifecycle(),
                v.startTime(),
                v.endTime(),
                v.remark(),
                v.conditionType(),
                new RewardActivityOverviewRes(
                        v.rules().size(),
                        first == null ? null : first.limit(),
                        first == null ? null : first.discountPrice(),
                        first != null && Boolean.TRUE.equals(first.freeDelivery()),
                        first == null ? null : first.point(),
                        first != null && first.giveCouponTemplateCounts() != null
                                && !first.giveCouponTemplateCounts().isEmpty()));
    }
}
