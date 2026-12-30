package com.lemnt.order.domain.payment.model;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 支付记录。
 */
public record PaymentRecord(
        Long id,
        String paymentNo,
        String orderNo,
        String channel,
        String channelTradeNo,
        BigDecimal amount,
        String status,
        String notifyId,
        Long memberId,
        LocalDateTime bookedAt) {
    public PaymentRecord(Long id, String paymentNo, String orderNo, String channel,
            String channelTradeNo, BigDecimal amount, String status, String notifyId) {
        this(id, paymentNo, orderNo, channel, channelTradeNo, amount, status, notifyId, null, null);
    }
}
