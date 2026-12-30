package com.lemnt.pay.domain.payment.model;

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
        BigDecimal channelFeeRate,
        BigDecimal channelFeeAmount,
        Long expiresAtEpochSecond,
        String notifyUrl,
        String refundNotifyUrl,
        boolean refundNotifySnapshot,
        Long memberId,
        LocalDateTime bookedAt) {
    public PaymentRecord(Long id, String paymentNo, String orderNo, String channel,
            String channelTradeNo, BigDecimal amount, String status, String notifyId,
            BigDecimal channelFeeRate, BigDecimal channelFeeAmount, Long expiresAtEpochSecond,
            String notifyUrl, String refundNotifyUrl, boolean refundNotifySnapshot) {
        this(id, paymentNo, orderNo, channel, channelTradeNo, amount, status, notifyId,
                channelFeeRate, channelFeeAmount, expiresAtEpochSecond, notifyUrl, refundNotifyUrl,
                refundNotifySnapshot, null, null);
    }

    public PaymentRecord(Long id, String paymentNo, String orderNo, String channel,
            String channelTradeNo, BigDecimal amount, String status, String notifyId,
            BigDecimal channelFeeRate, BigDecimal channelFeeAmount, Long expiresAtEpochSecond,
            String notifyUrl) {
        this(id, paymentNo, orderNo, channel, channelTradeNo, amount, status, notifyId,
                channelFeeRate, channelFeeAmount, expiresAtEpochSecond, notifyUrl, null, false);
    }

    /** 兼容没有手续费及有效期快照的支付记录。 */
    public PaymentRecord(
            Long id,
            String paymentNo,
            String orderNo,
            String channel,
            String channelTradeNo,
            BigDecimal amount,
            String status,
            String notifyId) {
        this(
                id,
                paymentNo,
                orderNo,
                channel,
                channelTradeNo,
                amount,
                status,
                notifyId,
                null,
                null,
                null,
                null);
    }
}
