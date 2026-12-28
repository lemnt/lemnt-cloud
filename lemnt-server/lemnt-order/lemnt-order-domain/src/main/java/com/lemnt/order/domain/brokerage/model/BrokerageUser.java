package com.lemnt.order.domain.brokerage.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 分销用户：保存推广关系、资格和可用、冻结及待追缴佣金。
 */
public record BrokerageUser(
        Long id,
        Long bindUserId,
        LocalDateTime bindUserTime,
        Boolean brokerageEnabled,
        LocalDateTime brokerageTime,
        BigDecimal brokeragePrice,
        BigDecimal frozenPrice,
        BigDecimal recoveryPrice)
        implements Serializable {
    /** 退款余额不足时挂账，后续可用入账优先抵扣；冻结金额仅由原订单退款或解冻变更。 */
    public BrokerageUser adjust(BigDecimal availableDelta, BigDecimal frozenDelta) {
        var net = brokeragePrice.add(availableDelta).subtract(recoveryPrice);
        return new BrokerageUser(
                id,
                bindUserId,
                bindUserTime,
                brokerageEnabled,
                brokerageTime,
                net.max(BigDecimal.ZERO),
                frozenPrice.add(frozenDelta),
                net.negate().max(BigDecimal.ZERO));
    }
}
