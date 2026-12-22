package com.lemnt.order.application.promotion.service;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.order.application.promotion.cmd.PromotionOrderCmd;
import com.lemnt.order.application.promotion.cmd.PromotionOrderLineCmd;
import com.lemnt.order.application.promotion.dto.PreparedPromotionOrder;
import com.lemnt.order.application.promotion.dto.PromotionOrderDraft;
import com.lemnt.order.application.settlement.dto.SettlementPreparationResult;
import com.lemnt.order.application.settlement.service.SettlementOrderService;
import com.lemnt.order.application.settlement.service.SettlementPreparationService;
import com.lemnt.order.domain.member.gateway.MemberLockGateway;
import com.lemnt.order.domain.promotion.gateway.PromotionOrderGateway;
import com.lemnt.order.domain.promotion.gateway.PromotionOrderItemGateway;
import com.lemnt.order.domain.promotion.model.PromotionOrder;
import com.lemnt.order.domain.promotion.model.PromotionOrderItem;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.util.List;
import java.util.Objects;

/**
 * 活动订单本地准备：请求幂等、结算快照和活动订单映射在同一事务内保存。
 */
@Component
@RequiredArgsConstructor
public class PromotionOrderPreparationService {
    private final MemberLockGateway memberLockGateway;
    private final PromotionOrderGateway promotionOrders;
    private final PromotionOrderItemGateway promotionOrderItems;
    private final PromotionOrderPricingService pricing;
    private final SettlementPreparationService settlements;
    private final SettlementOrderService orders;

    /**
     * 同请求编号返回原快照；活动已关闭时仍可重试原请求。
     */
    @Transactional(rollbackFor = Exception.class)
    public PreparedPromotionOrder prepare(PromotionOrderCmd cmd, String fingerprint) {
        // 首次查询前取得结算共用的会员锁，避免可重复读沿用等待前的快照，漏掉已提交的同请求活动单。
        memberLockGateway.lockMember(cmd.memberId());
        var previous = promotionOrders.findByRequest(cmd.memberId(), cmd.requestNo());
        if (previous != null && matches(previous, cmd)) {
            var order = orders.findByOrderNo(previous.orderNo());
            if (order == null) {
                order =
                        settlements
                                .preparePromotion(
                                        cmd.memberId(),
                                        cmd.requestNo(),
                                        fingerprint,
                                        () -> {
                                            throw new IllegalStateException("原提交快照已失效，请查询交易订单");
                                        },
                                        List.of())
                                .order();
            }
            if ("FAILED".equals(previous.status())) {
                promotionOrders.reopenFailed(previous.orderNo());
                previous = promotionOrders.findByOrderNo(previous.orderNo());
            }
            return new PreparedPromotionOrder(order, previous, false);
        }
        if (previous != null) {
            throw new ServiceException("请求编号已用于不同的活动订单内容", 409);
        }
        PromotionOrderDraft draft = pricing.price(cmd);
        SettlementPreparationResult result =
                settlements.preparePromotion(
                        cmd.memberId(), cmd.requestNo(), fingerprint, draft::quote, List.of());
        if (!result.created()) {
            var existing = promotionOrders.findByRequest(cmd.memberId(), cmd.requestNo());
            if (existing == null) {
                throw new IllegalStateException("活动订单尚未确认，请使用原请求重试");
            }
            if (!matches(existing, cmd)) {
                throw new ServiceException("请求编号已用于不同的活动订单内容", 409);
            }
            return new PreparedPromotionOrder(result.order(), existing, false);
        }
        try {
            var saved =
                    promotionOrders.save(
                            new PromotionOrder(
                                    null,
                                    result.order().orderNo(),
                                    cmd.requestNo(),
                                    cmd.memberId(),
                                    draft.activityType(),
                                    draft.activityId(),
                                    draft.recordId(),
                                    draft.headId(),
                                    draft.skuId(),
                                    draft.quantity(),
                                    draft.activityPrice(),
                                    draft.usePoint(),
                                    0,
                                    "CREATED",
                                    null,
                                    null,
                                    null));
            promotionOrderItems.saveAll(
                    result.order().orderNo(),
                    draft.lines().stream()
                            .map(
                                    line ->
                                            new PromotionOrderItem(
                                                    null,
                                                    result.order().orderNo(),
                                                    line.skuId(),
                                                    line.quantity(),
                                                    line.usePoint(),
                                                    0))
                            .toList());
            return new PreparedPromotionOrder(result.order(), saved, true);
        } catch (DuplicateKeyException exception) {
            var existing = promotionOrders.findByRequest(cmd.memberId(), cmd.requestNo());
            if (existing == null || !matches(existing, cmd)) {
                throw exception;
            }
            return new PreparedPromotionOrder(result.order(), existing, false);
        }
    }

    private boolean sameLines(String orderNo, List<PromotionOrderLineCmd> lines) {
        var saved = promotionOrderItems.byOrderNo(orderNo);
        if (saved.size() != lines.size()) {
            return false;
        }
        var expected =
                lines.stream().map(line -> line.skuId() + ":" + line.quantity()).sorted().toList();
        var actual =
                saved.stream().map(line -> line.skuId() + ":" + line.quantity()).sorted().toList();
        return expected.equals(actual);
    }

    private boolean matches(PromotionOrder value, PromotionOrderCmd cmd) {
        if (!Objects.equals(value.activityType(), cmd.activityType())
                || !Objects.equals(value.skuId(), cmd.skuId())
                || !Objects.equals(value.quantity(), cmd.quantity())) {
            return false;
        }
        if ("BARGAIN".equals(cmd.activityType())) {
            return Objects.equals(value.activityRecordId(), cmd.recordId());
        }
        if ("POINT".equals(cmd.activityType())) {
            if (promotionOrderItems.byOrderNo(value.orderNo()).isEmpty()) {
                return Objects.equals(value.activityId(), cmd.activityId())
                        && Objects.equals(value.skuId(), cmd.skuId())
                        && Objects.equals(value.quantity(), cmd.quantity());
            }
            return Objects.equals(value.activityId(), cmd.activityId())
                    && sameLines(value.orderNo(), cmd.lines());
        }
        return Objects.equals(value.activityId(), cmd.activityId())
                && Objects.equals(value.headId(), cmd.headId());
    }
}
