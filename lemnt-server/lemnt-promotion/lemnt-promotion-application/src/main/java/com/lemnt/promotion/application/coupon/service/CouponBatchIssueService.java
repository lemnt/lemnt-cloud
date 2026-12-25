package com.lemnt.promotion.application.coupon.service;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.promotion.domain.coupon.gateway.CouponBatchIssueGateway;
import com.lemnt.promotion.domain.coupon.gateway.CouponGateway;
import com.lemnt.promotion.domain.coupon.gateway.CouponTemplateGateway;
import com.lemnt.promotion.domain.coupon.model.Coupon;
import com.lemnt.promotion.domain.coupon.model.CouponBatchIssueRecord;
import com.lemnt.promotion.domain.coupon.model.CouponBatchIssueRules;
import com.lemnt.promotion.domain.coupon.model.CouponRules;
import com.lemnt.promotion.domain.member.gateway.MemberLockGateway;
import com.lemnt.promotion.domain.member.gateway.MemberLookupGateway;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.util.ArrayList;
import java.util.Objects;

/** 每个会员独立提交；持券、计数与批次结果在同一事务内持久化。 */
@Component
@RequiredArgsConstructor
public class CouponBatchIssueService {
    private final CouponBatchIssueGateway batches;
    private final CouponGateway coupons;
    private final CouponTemplateGateway templates;
    private final MemberLockGateway memberLocks;
    private final MemberLookupGateway members;

    @Transactional(rollbackFor = Exception.class)
    public CouponBatchIssueRecord begin(CouponBatchIssueRecord requested) {
        batches.createIfAbsent(requested);
        var current = batches.lock(requested.operatorId(), requested.requestNo());
        if (current == null) {
            throw new IllegalStateException("发券批次未记录");
        }
        if (!Objects.equals(current.templateId(), requested.templateId())
                || !current.templateRuleHash().equals(requested.templateRuleHash())
                || !current.memberIds().equals(requested.memberIds())
                || current.quantity() != requested.quantity()) {
            throw new ServiceException("该请求编号已绑定其他发券参数", 409);
        }
        return current;
    }

    @Transactional(rollbackFor = Exception.class)
    public void issueMember(Long operatorId, String requestNo, Long memberId) {
        var current = batches.lock(operatorId, requestNo);
        if (current == null || !current.memberIds().contains(memberId)) {
            throw new IllegalArgumentException("目标会员不属于该发券批次");
        }
        if (current.outcomes().stream().anyMatch(outcome -> memberId.equals(outcome.memberId()))) {
            return;
        }
        var outcome = issue(current, memberId);
        var outcomes = new ArrayList<>(current.outcomes());
        outcomes.add(outcome);
        batches.saveOutcomes(
                new CouponBatchIssueRecord(
                        current.operatorId(),
                        current.requestNo(),
                        current.templateId(),
                        current.templateRuleHash(),
                        current.memberIds(),
                        current.quantity(),
                        outcomes));
    }

    private CouponBatchIssueRecord.Outcome issue(CouponBatchIssueRecord batch, Long memberId) {
        memberLocks.lockMember(memberId);
        var member = members.findById(memberId);
        if (member == null || !Integer.valueOf(1).equals(member.status())) {
            return reject(memberId, "会员不存在或已禁用");
        }
        var template = templates.lockTemplate(batch.templateId());
        var now = templates.now();
        if (!CouponBatchIssueRules.available(template, now)) {
            return reject(memberId, "模板已停用、已过期或不支持后台发放");
        }
        if (!batch.templateRuleHash().equals(CouponBatchIssueRules.fingerprint(template))) {
            return reject(memberId, "模板规则已变化，请重新核对后发放");
        }
        if (template.takeLimitCount() != -1
                && coupons.takeCount(memberId, batch.templateId()) + batch.quantity()
                        > template.takeLimitCount()) {
            return reject(memberId, "本次发放将超过该会员的累计领券上限");
        }
        // 总名额仅限制 USER 主动领取。ADMIN 仍遵循原发放规则及会员累计限次。
        if (template.issuedCount() > Integer.MAX_VALUE - batch.quantity()) {
            return reject(memberId, "模板发放计数已达上限");
        }

        var ids = new ArrayList<Long>(batch.quantity());
        var terms = CouponRules.snapshot(template, now);
        for (int index = 0; index < batch.quantity(); index++) {
            if (!templates.takeQuota(batch.templateId())) {
                // 状态或有效期在写入期间改变时回滚整个会员发放，不提交部分张数。
                throw new ServiceException("模板已不可发放，请查询原批次结果后重试", 409);
            }
            var coupon =
                    coupons.insertCoupon(
                            new Coupon(
                                    null,
                                    batch.templateId(),
                                    memberId,
                                    "AVAILABLE",
                                    null,
                                    terms,
                                    null));
            ids.add(Objects.requireNonNull(coupon.id(), "持券编号未返回"));
        }
        return new CouponBatchIssueRecord.Outcome(memberId, ids, null);
    }

    private static CouponBatchIssueRecord.Outcome reject(Long memberId, String reason) {
        return new CouponBatchIssueRecord.Outcome(memberId, java.util.List.of(), reason);
    }
}
