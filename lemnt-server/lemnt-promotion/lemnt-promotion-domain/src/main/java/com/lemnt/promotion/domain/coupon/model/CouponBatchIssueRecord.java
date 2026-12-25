package com.lemnt.promotion.domain.coupon.model;

import java.util.List;

/** 后台发券请求及已提交结果；撤回优惠券不删除发券事实。 */
public record CouponBatchIssueRecord(
        Long operatorId,
        String requestNo,
        Long templateId,
        String templateRuleHash,
        List<Long> memberIds,
        int quantity,
        List<Outcome> outcomes) {
    public record Outcome(Long memberId, List<Long> couponIds, String rejectionReason) {}
}
