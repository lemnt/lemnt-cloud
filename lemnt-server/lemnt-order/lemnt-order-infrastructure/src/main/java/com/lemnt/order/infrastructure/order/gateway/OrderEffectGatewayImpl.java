package com.lemnt.order.infrastructure.order.gateway;

import com.lemnt.order.domain.aftersale.model.AfterSale;
import com.lemnt.order.domain.inventory.gateway.InventoryGateway;
import com.lemnt.order.domain.member.gateway.MemberTradeGateway;
import com.lemnt.order.domain.member.model.MemberTradeChange;
import com.lemnt.order.domain.order.gateway.OrderEffectGateway;
import com.lemnt.order.domain.order.gateway.PromotionResourceGateway;
import com.lemnt.order.domain.order.model.TradeOrder;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;

/** 仅在订单事务提交后执行远端写入，失败由 RocketMQ 重新投递。 */
@Component
@RequiredArgsConstructor
public class OrderEffectGatewayImpl implements OrderEffectGateway {

    private final PromotionResourceGateway promotion;
    private final InventoryGateway inventory;
    private final MemberTradeGateway members;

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
        if (afterSale.restock()) {
            inventory.returnStock(no, refundNo, afterSale.skuId(), afterSale.quantity());
        } else {
            inventory.reverseSales(no, refundNo, afterSale.skuId(), afterSale.quantity());
        }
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
