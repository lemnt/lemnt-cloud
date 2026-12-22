package com.lemnt.pay.application.payment.dto;

import java.io.Serializable;
import java.math.BigDecimal;

/**
 * 支付统计输出。
 *
 * @param payCount 区间内支付成功笔数
 * @param payAmount 区间内支付成功金额，元
 * @param refundCount 区间内退款成功笔数
 * @param refundAmount 区间内退款成功金额，元
 * @param walletBalance 全部钱包余额合计，元
 * @param walletRecharge 全部钱包累计充值合计，元
 * @param walletExpense 全部钱包累计净消费合计，元
 */
public record PaymentStatisticsDTO(
        long payCount,
        BigDecimal payAmount,
        long refundCount,
        BigDecimal refundAmount,
        BigDecimal walletBalance,
        BigDecimal walletRecharge,
        BigDecimal walletExpense)
        implements Serializable {}
