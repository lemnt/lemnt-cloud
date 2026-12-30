package com.lemnt.pay.client.dto;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 可信内部支付流水快照，金额单位元。
 */
public record PaymentResultDTO(
        String paymentNo,
        String orderNo,
        String channel,
        String channelTradeNo,
        BigDecimal amount,
        String status,
        Long memberId,
        LocalDateTime bookedAt)
        implements Serializable {
    /** 旧提供方没有付款归属/入账时间快照，不能推断。 */
    public PaymentResultDTO(String paymentNo, String orderNo, String channel, String channelTradeNo,
            BigDecimal amount, String status) {
        this(paymentNo, orderNo, channel, channelTradeNo, amount, status, null, null);
    }
}
