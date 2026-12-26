package com.lemnt.order.application.brokerage.service;

import com.lemnt.order.domain.aftersale.model.AfterSale;
import com.lemnt.order.domain.brokerage.gateway.OrderCommissionLineGateway;
import com.lemnt.order.domain.brokerage.gateway.ProductCommissionGateway;
import com.lemnt.order.domain.brokerage.model.OrderCommissionLine;
import com.lemnt.order.domain.order.gateway.TradeOrderItemGateway;
import com.lemnt.order.domain.order.model.TradeOrder;
import com.lemnt.order.domain.order.model.TradeOrderItem;
import com.lemnt.order.domain.settlement.model.SettlementRules;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** 订单的建单计佣单价、实际入账值和按行退款口径。 */
@Component
@RequiredArgsConstructor
public class OrderCommissionService {
    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2);

    private final ProductCommissionGateway products;
    private final TradeOrderItemGateway orderItems;
    private final OrderCommissionLineGateway snapshots;

    /** 按优惠快照相同的报价行序号归集会员优惠，建单后不再回查商品价格和会员等级。 */
    @Transactional(propagation = Propagation.MANDATORY)
    public void capture(Long orderId, TradeOrder order) {
        var items = order.items();
        var memberDiscounts = new LinkedHashMap<String, BigDecimal>();
        for (var promotion : order.promotions()) {
            if ("MEMBER_LEVEL".equals(promotion.promotionType())) {
                for (var row : promotion.items()) {
                    memberDiscounts.merge(row.quoteLineKey(), row.discountAmount(), BigDecimal::add);
                }
            }
        }
        var bySku =
                products.fixedCommissions(
                        items.stream().map(TradeOrderItem::productId).distinct().toList());
        var first = ZERO;
        var second = ZERO;
        var savedItems = orderItems.items(orderId);
        if (savedItems.size() != items.size()) {
            throw new IllegalStateException("计佣商品行数量与报价不一致");
        }
        for (int index = 0; index < savedItems.size(); index++) {
            var item = savedItems.get(index);
            if (!item.productId().equals(items.get(index).productId()) || item.payAmount() == null) {
                throw new IllegalStateException("计佣商品行与报价不一致或缺少实付快照");
            }
            var discount = memberDiscounts.getOrDefault(String.valueOf(index), ZERO);
            var unitPrice =
                    item.lineAmount().subtract(discount)
                            .divide(BigDecimal.valueOf(item.quantity()), 2, RoundingMode.DOWN);
            var fixed = bySku.get(item.productId());
            if (fixed != null) {
                var quantity = BigDecimal.valueOf(item.quantity());
                first = first.add(fixed.first().multiply(quantity));
                second = second.add(fixed.second().multiply(quantity));
            }
            snapshots.insert(
                    new OrderCommissionLine(orderId, item.orderItemId(), unitPrice, fixed, null, null));
        }
        SettlementRules.money(first, true);
        SettlementRules.money(second, true);
    }

    /** 无佣金行快照的历史订单沿用整单计算。 */
    public List<OrderCommissionLine> lines(Long orderId) {
        return snapshots.lines(orderId);
    }

    /** 按商品行计算支付确认时的实发佣金，金额统一保留两位小数。 */
    public Map<Long, BigDecimal> amounts(
            List<OrderCommissionLine> lines,
            List<TradeOrderItem> items,
            int level,
            Integer percent) {
        if (lines.size() != items.size()) {
            throw new IllegalStateException("佣金快照与订单商品行不一致");
        }
        var byId =
                items.stream()
                        .collect(
                                Collectors.toMap(TradeOrderItem::orderItemId, Function.identity()));
        var result = new LinkedHashMap<Long, BigDecimal>();
        for (var line : lines) {
            var item = byId.get(line.orderItemId());
            if (item == null || item.payAmount() == null) {
                throw new IllegalStateException("佣金快照缺少原订单行实付");
            }
            var fixed = line.fixed();
            BigDecimal amount;
            var quantity = BigDecimal.valueOf(item.quantity());
            if (fixed != null) {
                amount = (level == 1 ? fixed.first() : fixed.second()).multiply(quantity);
            } else if (line.commissionUnitPrice() != null) {
                // 单件佣金先向下取整到分，再乘件数，不对运费计佣。
                amount = percentage(line.commissionUnitPrice(), percent).multiply(quantity);
            } else {
                amount = percentage(item.payAmount(), percent);
            }
            result.put(line.orderItemId(), amount);
        }
        return result;
    }

    /** 冻结实发金额，与佣金余额变更在同一事务内提交。 */
    public void recordEarned(Map<Long, BigDecimal> amounts, int level) {
        amounts.forEach(
                (id, amount) -> {
                    if (!snapshots.recordEarned(id, level, amount)) {
                        throw new IllegalStateException("订单行佣金已入账或快照缺失");
                    }
                });
    }

    /** 固定部分按累计已退款件数扣回，全局比例部分按原行累计实退款扣回。 */
    public BigDecimal recalled(
            List<OrderCommissionLine> lines,
            List<TradeOrderItem> items,
            List<AfterSale> successfulRefunds,
            int level) {
        if (lines.size() != items.size()) {
            throw new IllegalStateException("佣金退款缺少原行快照");
        }
        var byId =
                items.stream()
                        .collect(
                                Collectors.toMap(TradeOrderItem::orderItemId, Function.identity()));
        var byItem =
                successfulRefunds.stream().collect(Collectors.groupingBy(AfterSale::orderItemId));
        var sum = ZERO;
        for (var line : lines) {
            var earned = line.earned(level);
            var item = byId.get(line.orderItemId());
            if (item == null || item.payAmount() == null || earned == null) {
                throw new IllegalStateException("佣金退款缺少原行入账事实");
            }
            var refunds = byItem.getOrDefault(line.orderItemId(), List.of());
            if (refunds.isEmpty() || earned.signum() == 0) {
                continue;
            }
            boolean byAmount = line.fixed() == null && item.payAmount().signum() > 0;
            var basis =
                    byAmount
                            ? refunds.stream().map(AfterSale::amount).reduce(ZERO, BigDecimal::add)
                            : BigDecimal.valueOf(
                                    refunds.stream().mapToLong(AfterSale::quantity).sum());
            var total =
                    byAmount ? item.payAmount() : BigDecimal.valueOf(item.quantity());
            if (total.signum() <= 0 || basis.signum() < 0 || basis.compareTo(total) > 0) {
                throw new IllegalStateException("原行佣金退款超出订单范围");
            }
            sum = sum.add(earned.multiply(basis).divide(total, 2, RoundingMode.DOWN));
        }
        return sum;
    }

    /** 沿用现有订单的百分比精度和向下取整规则。 */
    public static BigDecimal percentage(BigDecimal amount, Integer percent) {
        return percent == null || percent <= 0
                ? ZERO
                : amount.multiply(BigDecimal.valueOf(percent))
                        .movePointLeft(2)
                        .setScale(2, RoundingMode.DOWN);
    }
}
