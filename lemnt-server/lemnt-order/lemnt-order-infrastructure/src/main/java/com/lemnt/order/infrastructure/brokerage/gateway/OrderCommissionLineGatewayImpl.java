package com.lemnt.order.infrastructure.brokerage.gateway;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.core.toolkit.support.SFunction;
import com.lemnt.order.domain.brokerage.gateway.OrderCommissionLineGateway;
import com.lemnt.order.domain.brokerage.model.FixedCommission;
import com.lemnt.order.domain.brokerage.model.OrderCommissionLine;
import com.lemnt.order.infrastructure.order.dataobject.TradeOrderItemDO;
import com.lemnt.order.infrastructure.order.mapper.TradeOrderItemMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

@Component
@RequiredArgsConstructor
public class OrderCommissionLineGatewayImpl implements OrderCommissionLineGateway {
    private final TradeOrderItemMapper mapper;

    /** 仅初始化本订单尚未计佣的明细，旧行已记录的金额不能覆盖。 */
    @Override
    public void insert(OrderCommissionLine line) {
        var fixed = line.fixed();
        if (mapper.update(
                        null,
                        Wrappers.<TradeOrderItemDO>lambdaUpdate()
                                .eq(TradeOrderItemDO::getId, line.orderItemId())
                                .eq(TradeOrderItemDO::getOrderId, line.orderId())
                                .isNull(TradeOrderItemDO::getCommissionUnitPrice)
                                .isNull(TradeOrderItemDO::getFirstFixed)
                                .isNull(TradeOrderItemDO::getFirstEarned)
                                .isNull(TradeOrderItemDO::getSecondEarned)
                                .set(
                                        TradeOrderItemDO::getCommissionUnitPrice,
                                        line.commissionUnitPrice())
                                .set(
                                        TradeOrderItemDO::getFirstFixed,
                                        fixed == null ? null : fixed.first())
                                .set(
                                        TradeOrderItemDO::getSecondFixed,
                                        fixed == null ? null : fixed.second()))
                != 1) {
            throw new IllegalStateException("佣金配置快照写入失败");
        }
    }

    @Override
    public List<OrderCommissionLine> lines(Long orderId) {
        return mapper
                .selectList(
                        Wrappers.<TradeOrderItemDO>lambdaQuery()
                                .eq(TradeOrderItemDO::getOrderId, orderId)
                                .select(
                                        TradeOrderItemDO::getId,
                                        TradeOrderItemDO::getOrderId,
                                        TradeOrderItemDO::getCommissionUnitPrice,
                                        TradeOrderItemDO::getFirstFixed,
                                        TradeOrderItemDO::getSecondFixed,
                                        TradeOrderItemDO::getFirstEarned,
                                        TradeOrderItemDO::getSecondEarned)
                                .orderByAsc(TradeOrderItemDO::getId))
                .stream()
                // 旧订单没有佣金行时仍按整单计算，不能把空字段当作零佣金。
                .filter(
                        row ->
                                row.getCommissionUnitPrice() != null
                                        || row.getFirstFixed() != null
                                        || row.getFirstEarned() != null
                                        || row.getSecondEarned() != null)
                .map(
                        row ->
                                new OrderCommissionLine(
                                        row.getOrderId(),
                                        row.getId(),
                                        row.getCommissionUnitPrice(),
                                        row.getFirstFixed() == null
                                                ? null
                                                : new FixedCommission(
                                                        row.getFirstFixed(), row.getSecondFixed()),
                                        row.getFirstEarned(),
                                        row.getSecondEarned()))
                .toList();
    }

    @Override
    public boolean recordEarned(Long orderItemId, int level, BigDecimal earned) {
        SFunction<TradeOrderItemDO, BigDecimal> column =
                switch (level) {
                    case 1 -> TradeOrderItemDO::getFirstEarned;
                    case 2 -> TradeOrderItemDO::getSecondEarned;
                    default -> throw new IllegalArgumentException("佣金等级无效");
                };
        return mapper.update(
                        null,
                        Wrappers.<TradeOrderItemDO>lambdaUpdate()
                                .eq(TradeOrderItemDO::getId, orderItemId)
                                .isNull(column)
                                .set(column, earned))
                == 1;
    }
}
