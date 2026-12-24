package com.lemnt.promotion.application.coupon.dto;

import com.lemnt.promotion.domain.coupon.model.CouponBatchIssueRecord;

import java.io.Serializable;
import java.util.List;

public record CouponBatchIssueDTO(
        String requestNo,
        Long templateId,
        String templateRuleHash,
        List<Long> memberIds,
        int quantity,
        List<OutcomeDTO> outcomes)
        implements Serializable {
    public record OutcomeDTO(Long memberId, List<Long> couponIds, String rejectionReason)
            implements Serializable {}

    public static CouponBatchIssueDTO from(CouponBatchIssueRecord record) {
        return new CouponBatchIssueDTO(
                record.requestNo(),
                record.templateId(),
                record.templateRuleHash(),
                record.memberIds(),
                record.quantity(),
                record.outcomes().stream()
                        .map(
                                outcome ->
                                        new OutcomeDTO(
                                                outcome.memberId(),
                                                outcome.couponIds(),
                                                outcome.rejectionReason()))
                        .toList());
    }
}
