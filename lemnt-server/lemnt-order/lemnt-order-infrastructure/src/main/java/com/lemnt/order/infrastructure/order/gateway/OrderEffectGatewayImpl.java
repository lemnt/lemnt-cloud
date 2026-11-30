package com.lemnt.order.infrastructure.order.gateway;

import com.lemnt.order.domain.aftersale.model.AfterSale;
import com.lemnt.order.domain.inventory.gateway.InventoryGateway;
import com.lemnt.order.domain.member.gateway.MemberTradeGateway;
import com.lemnt.order.domain.member.model.MemberTradeChange;
import com.lemnt.order.domain.order.gateway.OrderEffectGateway;
import com.lemnt.order.domain.order.gateway.PromotionResourceGateway;
import com.lemnt.order.domain.order.model.TradeOrder;
import com.lemnt.order.domain.payment.gateway.PaymentGateway;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 订单生命周期的同步跨域影响。
 *
 * <p>与 {@code verify} 阶段的同步冻结保持一致：营销、商品、会员三个远程调用都在调用方的
 * 本地事务内发起（{@code MANDATORY} 保证不存在无事务调用），任一失败整体回滚，
 * 不引入补偿表与重试任务。金额与积分为原订单冻结事实，不按当前配置重新计算。
 *
 * <p>顺序固定为营销 → 商品 → 会员：营销核销失败概率最低且最先释放券占用，
 * 商品销量与会员资产属于结果性记账，放在最后便于失败时前两步在同一事务内一并回滚。
 */
@Component
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY, rollbackFor = Exception.class)
public class OrderEffectGatewayImpl implements OrderEffectGateway {

    private final PromotionResourceGateway promotion;
    private final InventoryGateway inventory;
    private final MemberTradeGateway members;
    private final PaymentGateway payments;

    @Override
    public void paid(TradeOrder order) {
        String no = order.orderNo();
        promotion.confirm(no);
        inventory.confirmSales(no, stockLines(order));
        members.apply(
                new MemberTradeChange(
                        order.memberId(),
                        "PAID",
                        no,
                        null,
                        order.usePoint(),
                        order.givePoint(),
                        fen(order.totalAmount()),
                        0,
                        false,
                        0));
        // 支付赠送券按原订单冻结事实发放，被调方以唯一键幂等，重复通知不会重复发券。
        promotion.giftIssue(order.memberId(), order.orderNo(), order.giveCouponTemplateCounts());
    }

    @Override
    public void closed(TradeOrder order) {
        String no = order.orderNo();
        promotion.rollback(no);
        stockLines(order)
                .forEach((skuId, quantity) -> inventory.cancelReservation(no, skuId, quantity));
        members.apply(
                new MemberTradeChange(
                        order.memberId(),
                        "CLOSED",
                        no,
                        null,
                        order.usePoint(),
                        order.givePoint(),
                        fen(order.totalAmount()),
                        0,
                        false,
                        0));
        // 关闭交易侧支付单，避免关单后仍能完成旧支付单；已成功的支付单由退款流程处理。
        payments.close(order.orderNo());
    }

    @Override
    public void afterSaleCompleted(AfterSale afterSale, TradeOrder order, boolean full) {
        if (!Integer.valueOf(1).equals(afterSale.refundRuleVersion())
                || afterSale.skuId() == null
                || afterSale.quantity() == null
                || afterSale.returnUsePoint() == null
                || afterSale.deductGivePoint() == null) {
            throw new IllegalStateException("售后冻结方案不完整，不能按当前规则补历史");
        }
        String no = order.orderNo();
        String refundNo = afterSale.refundNo();
        promotion.refund(no, refundNo, afterSale.skuId(), afterSale.quantity(), full);
        inventory.returnStock(no, refundNo, afterSale.skuId(), afterSale.quantity());
        members.apply(
                new MemberTradeChange(
                        afterSale.memberId(),
                        "REFUND",
                        no,
                        refundNo,
                        order.usePoint(),
                        order.givePoint(),
                        fen(order.totalAmount()),
                        fen(afterSale.amount()),
                        full,
                        afterSale.returnUsePoint(),
                        afterSale.deductGivePoint(),
                        afterSale.refundRuleVersion()));
    }

    /**
     * 按SKU聚合订单行的件数，与预占时使用的键一致。
     */
    private Map<Long, Integer> stockLines(TradeOrder order) {
        var values = new LinkedHashMap<Long, Integer>();
        for (var item : order.items())
            values.merge(item.productId(), item.quantity(), Math::addExact);
        return values;
    }

    /**
     * 订单金额单位为元，会员与营销协议按分记账，统一在此换算，避免调用方各写一遍。
     */
    private long fen(BigDecimal amount) {
        return amount == null ? 0 : amount.movePointRight(2).longValueExact();
    }
}
