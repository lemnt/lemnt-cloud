package com.lemnt.order.infrastructure.order.gateway;

import com.lemnt.member.client.MemberOrderBenefitsClient;
import com.lemnt.order.domain.aftersale.model.AfterSale;
import com.lemnt.order.domain.order.gateway.OrderBenefitsProgressGateway;
import com.lemnt.order.domain.order.gateway.OrderResourceGateway;
import com.lemnt.order.domain.promotion.gateway.PromotionOrderGateway;
import com.lemnt.product.client.ProductCatalogClient;
import com.lemnt.product.client.bo.StockReservationQueryBo;
import com.lemnt.promotion.client.PromotionLockClient;

import org.apache.dubbo.config.annotation.DubboReference;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.util.LinkedHashMap;
import java.util.Set;

/**
 * 原事件成功消费的回执才代表权益完成，任一远端失败继续保留待处理。
 */
@Component
@RequiredArgsConstructor
public class OrderBenefitsProgressGatewayImpl implements OrderBenefitsProgressGateway {
    private final OrderResourceGateway orders;
    private final PromotionOrderGateway activities;

    @DubboReference(check = false, timeout = 5000, retries = 0)
    private ProductCatalogClient products;

    @DubboReference(check = false, timeout = 5000, retries = 0)
    private PromotionLockClient promotions;

    @DubboReference(check = false, timeout = 5000, retries = 0)
    private MemberOrderBenefitsClient members;

    public boolean paid(String no) {
        return stockComplete(no, false);
    }

    @Override
    public boolean closed(String no) {
        return stockComplete(no, true);
    }

    /** 按预占使用的 SKU 汇总口径检查每行数量和终态。 */
    private boolean stockComplete(String no, boolean closed) {
        var plan = orders.plan(no);
        var quantities = new LinkedHashMap<Long, Integer>();
        plan.lines().forEach(l -> quantities.merge(l.skuId(), l.quantity(), Math::addExact));
        for (var line : quantities.entrySet()) {
            var r = products.reservationStatus(new StockReservationQueryBo(no, line.getKey()));
            if (r == null
                    || r.quantity() != line.getValue()
                    || !(closed
                            ? Set.of("RELEASED", "RELEASED_RESERVED", "CANCELLED")
                                    .contains(r.status())
                            : "CONFIRMED".equals(r.status()))) return false;
        }
        var promotion = promotions.query(no);
        if (closed)
            return promotion != null
                    && "RELEASED".equals(promotion.status())
                    && members.closedApplied(plan.memberId(), no);
        return promotion != null && "PAID".equals(promotion.status()) && members.paidApplied(no);
    }

    public boolean refunded(AfterSale af) {
        if (af.skuId() == null || af.quantity() == null || af.refundRuleVersion() == null)
            return false;
        var r = products.reservationStatus(new StockReservationQueryBo(af.refundNo(), af.skuId()));
        return r != null
                && "RETURNED".equals(r.status())
                && r.quantity() == af.quantity()
                && af.orderNo().equals(r.sourceNo())
                && promotions.refundApplied(af.refundNo())
                && members.refundApplied(af.refundNo())
                && combinationComplete(af);
    }

    /** 旧售后回执可能早于退团处理。实际重放仍按各笔售后冻结事实判定是否全退。 */
    private boolean combinationComplete(AfterSale af) {
        var activity = activities.findByOrderNo(af.orderNo());
        return activity == null
                || !"COMBINATION".equals(activity.activityType())
                || !"REFUNDED".equals(activity.status())
                || promotions.combinationReleased(
                        activity.memberId(), activity.activityId(), af.orderId());
    }
}
