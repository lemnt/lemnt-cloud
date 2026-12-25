package com.lemnt.promotion.application.coupon.executor;

import com.lemnt.promotion.application.coupon.cmd.CouponBatchIssueCmd;
import com.lemnt.promotion.application.coupon.dto.CouponBatchIssueDTO;
import com.lemnt.promotion.application.coupon.service.CouponBatchIssueService;
import com.lemnt.promotion.domain.coupon.gateway.CouponBatchIssueGateway;
import com.lemnt.promotion.domain.coupon.model.CouponBatchIssueRecord;
import com.lemnt.promotion.domain.coupon.model.CouponBatchIssueRules;
import com.lemnt.promotion.domain.coupon.model.CouponRules;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.util.List;

@Component
@RequiredArgsConstructor
public class CouponBatchIssueCmdExe {
    private final CouponBatchIssueService service;
    private final CouponBatchIssueGateway batches;

    /** 不开启外层事务；网络中断或不可预期异常时先前提交的会员仍可按编号查回。 */
    public CouponBatchIssueDTO execute(CouponBatchIssueCmd cmd) {
        CouponRules.id(cmd.operatorId());
        CouponRules.id(cmd.templateId());
        if (cmd.requestNo() == null
                || !cmd.requestNo()
                        .matches("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")
                || cmd.templateRuleHash() == null
                || !cmd.templateRuleHash().matches("[a-f0-9]{64}")) {
            throw new IllegalArgumentException("发券请求编号或模板规则摘要不合法");
        }
        var ids = cmd.memberIds();
        if (ids == null
                || ids.isEmpty()
                || ids.size() > CouponBatchIssueRules.MAX_MEMBERS
                || cmd.quantity() < 1
                || cmd.quantity() > CouponBatchIssueRules.MAX_PER_MEMBER
                || ids.size() * cmd.quantity() > CouponBatchIssueRules.MAX_COUPONS) {
            throw new IllegalArgumentException("单批会员数量、每人张数或发放总数超限");
        }
        ids.forEach(CouponRules::id);
        if (ids.stream().distinct().count() != ids.size()) {
            throw new IllegalArgumentException("目标会员编号重复");
        }
        var batch =
                service.begin(
                        new CouponBatchIssueRecord(
                                cmd.operatorId(),
                                cmd.requestNo(),
                                cmd.templateId(),
                                cmd.templateRuleHash(),
                                List.copyOf(ids),
                                cmd.quantity(),
                                List.of()));
        for (var memberId : batch.memberIds()) {
            if (batch.outcomes().stream()
                    .noneMatch(outcome -> memberId.equals(outcome.memberId()))) {
                service.issueMember(batch.operatorId(), batch.requestNo(), memberId);
            }
        }
        return CouponBatchIssueDTO.from(batches.find(batch.operatorId(), batch.requestNo()));
    }
}
