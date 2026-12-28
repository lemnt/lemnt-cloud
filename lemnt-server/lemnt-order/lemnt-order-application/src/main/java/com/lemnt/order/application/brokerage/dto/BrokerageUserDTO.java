package com.lemnt.order.application.brokerage.dto;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/** 分销用户输出。 */
public record BrokerageUserDTO(
        Long id,
        Long bindUserId,
        String bindNickname,
        String bindAvatar,
        Boolean brokerageEnabled,
        BigDecimal brokeragePrice,
        BigDecimal frozenPrice,
        BigDecimal recoveryPrice,
        long firstLevelCount,
        long secondLevelCount,
        String nickname,
        String avatar,
        LocalDateTime bindUserTime,
        LocalDateTime brokerageTime)
        implements Serializable {}
