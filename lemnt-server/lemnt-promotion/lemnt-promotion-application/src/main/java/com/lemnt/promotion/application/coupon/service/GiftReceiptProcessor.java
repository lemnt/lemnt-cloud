package com.lemnt.promotion.application.coupon.service;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.promotion.domain.coupon.gateway.CouponGateway;
import com.lemnt.promotion.domain.coupon.gateway.CouponTemplateGateway;
import com.lemnt.promotion.domain.coupon.gateway.GiftReceiptGateway;
import com.lemnt.promotion.domain.coupon.model.Coupon;
import com.lemnt.promotion.domain.coupon.model.CouponRules;
import com.lemnt.promotion.domain.member.gateway.MemberLockGateway;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

/**
 * One local transaction: the ledger never reports ISSUED before the original coupon really exists.
 */
@Component
@RequiredArgsConstructor
public class GiftReceiptProcessor {
    private final GiftReceiptGateway tasks;
    private final MemberLockGateway members;
    private final CouponTemplateGateway templates;
    private final CouponGateway coupons;

    /** Recheck the operation type after row lock. A stale issue screen cannot revoke a coupon. */
    @Transactional(rollbackFor = Exception.class, isolation = Isolation.READ_COMMITTED)
    public String retry(long id, long operator, boolean recall) {
        var hint = tasks.get(id);
        if (hint == null) throw new ServiceException("赠券记录不存在", 404);
        members.lockMember(hint.memberId());
        if ("FULL".equals(tasks.lock(id).refundScope()) != recall)
            throw new ServiceException("权益状态已变更，请刷新后重试", 409);
        return process(id, operator);
    }

    /**
     * Only an actual manager assessment can resolve an ambiguous partial refund; cannot override a
     * full refund.
     */
    @Transactional(rollbackFor = Exception.class, isolation = Isolation.READ_COMMITTED)
    public String decide(long id, long operator, String choice, String note) {
        if (operator <= 0
                || choice == null
                || !Set.of("KEEP", "WAIVE").contains(choice)
                || note == null
                || note.isBlank()
                || note.length() > 240) throw new IllegalArgumentException("核实结论或原因不合法");
        var hint = tasks.get(id);
        if (hint == null) throw new ServiceException("赠券记录不存在", 404);
        members.lockMember(hint.memberId());
        var row = tasks.lock(id);
        if (row.decision() != null) {
            if (choice.equals(row.decision())
                    && note.trim().equals(row.decisionNote())
                    && row.decisionOperator() == operator) return row.state();
            throw new ServiceException("已登记不同核实结论", 409);
        }
        if (row.reason() == null
                || !Set.of("PARTIAL_REFUND", "HISTORICAL_VERIFY").contains(row.reason())
                || tasks.issued(row) != null
                || !tasks.decide(id, operator, choice, note.trim()))
            throw new ServiceException("仅可核实尚未签发的存量或部分退款权益", 409);
        return process(id, operator);
    }

    @Transactional(rollbackFor = Exception.class, isolation = Isolation.READ_COMMITTED)
    public String process(long id, Long operatorId) {
        var hint = tasks.get(id);
        if (hint == null) throw new ServiceException("赠券记录不存在", 404);
        members.lockMember(hint.memberId());
        var row = tasks.lock(id);
        if (!"PENDING".equals(row.state()) && !(operatorId != null && "REVIEW".equals(row.state())))
            return row.state();
        var fact =
                tasks.issued(row); // Includes logically revoked rows. Never create a replacement.
        String state;
        String reason = null;
        Long couponId = fact != null ? fact.id() : row.couponId();
        if (row.couponId() != null && (fact == null || !row.couponId().equals(fact.id()))) {
            state = "REVIEW";
            reason = "FACT_MISMATCH";
            couponId =
                    row.couponId(); // Never replace the recorded identity with a conflicting fact.
        } else if (fact != null && fact.deleted()) {
            state = "REVOKED";
        } else if ("FULL".equals(row.refundScope())) {
            if (fact == null) state = "CANCELLED";
            else if (row.historicalOperator() != null && operatorId == null) {
                state = "REVIEW";
                reason = "HISTORICAL_RECALL";
            } else if (Set.of("AVAILABLE", "EXPIRED").contains(fact.status())
                    && coupons.revoke(row.memberId(), fact.id())) {
                templates.changeCounts(row.templateId(), -1, 0);
                state = "REVOKED";
            } else {
                state = "REVIEW";
                reason = "USED_OR_LOCKED";
            }
        } else if (fact != null) {
            state = "ISSUED";
        } else if ("WAIVE".equals(row.decision())) {
            state = "CANCELLED";
            reason = "MANUAL_WAIVER";
        } else if ("PARTIAL".equals(row.refundScope()) && !"KEEP".equals(row.decision())) {
            state = "REVIEW";
            reason = "PARTIAL_REFUND";
        } else if (row.historicalOperator() != null && !"KEEP".equals(row.decision())) {
            state = "REVIEW";
            reason = "HISTORICAL_VERIFY";
        } else {
            var template = templates.lockTemplate(row.templateId());
            if (template == null || !template.enabled()) reason = "TEMPLATE_UNAVAILABLE";
            else {
                var now = templates.now();
                if ("DATE".equals(template.validityType()) && !template.validUntil().isAfter(now))
                    reason = "TEMPLATE_EXPIRED";
                else if (!templates.takeQuota(row.templateId())) reason = "QUOTA_UNAVAILABLE";
                else
                    couponId =
                            coupons.insertCoupon(
                                            new Coupon(
                                                    null,
                                                    row.templateId(),
                                                    row.memberId(),
                                                    "AVAILABLE",
                                                    null,
                                                    CouponRules.snapshot(template, now),
                                                    null,
                                                    row.orderNo(),
                                                    row.giftSequence()))
                                    .id();
            }
            state = reason == null ? "ISSUED" : "REVIEW";
        }
        tasks.finish(id, state, reason, couponId, operatorId);
        return state;
    }
}
