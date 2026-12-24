package com.lemnt.promotion.adapter.admin.coupon.res;

import com.lemnt.promotion.application.coupon.dto.CouponBatchIssueDTO;

import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

@Schema(description = "后台发券批次结果，未返回结果的目标会员尚未确认完成")
public record CouponBatchIssueRes(
        @Schema(description = "发券批次请求编号") String requestNo,
        @Schema(description = "优惠券模板编号") Long templateId,
        @Schema(description = "已确认模板规则摘要") String templateRuleHash,
        @Schema(description = "同次确认的全部目标会员编号") List<Long> memberIds,
        @Schema(description = "每会员确认的张数") int quantity,
        @Schema(description = "已提交的逐会员结果，未出现的会员未确认") List<OutcomeRes> outcomes) {
    @Schema(description = "逐会员持久化发券结果")
    public record OutcomeRes(
            @Schema(description = "目标会员编号") Long memberId,
            @Schema(description = "实际发券编号，拒绝时为空") List<Long> couponIds,
            @Schema(description = "未发券的明确拒绝原因，成功时为空") String rejectionReason) {}

    public static CouponBatchIssueRes from(CouponBatchIssueDTO dto) {
        return new CouponBatchIssueRes(
                dto.requestNo(),
                dto.templateId(),
                dto.templateRuleHash(),
                dto.memberIds(),
                dto.quantity(),
                dto.outcomes().stream()
                        .map(
                                outcome ->
                                        new OutcomeRes(
                                                outcome.memberId(),
                                                outcome.couponIds(),
                                                outcome.rejectionReason()))
                        .toList());
    }
}
