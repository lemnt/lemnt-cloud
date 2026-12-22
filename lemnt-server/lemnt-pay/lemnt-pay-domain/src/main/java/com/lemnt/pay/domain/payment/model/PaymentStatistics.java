package com.lemnt.pay.domain.payment.model;

import java.math.BigDecimal;

/**
 * 支付统计聚合结果。
 *
 * <p>区间指标按记录创建时间归期，{@code paidTime} 只用于取实际到账笔数；
 * 钱包三项（余额、累计充值、累计净消费）为全量快照，不受区间影响，与源侧支付概览一致。
 * 金额单位元。
 */
public final class PaymentStatistics {

    private PaymentStatistics() {}

    /**
     * 支付概览。
     *
     * @param payCount 区间内支付成功笔数
     * @param payAmount 区间内支付成功金额，元
     * @param refundCount 区间内退款成功笔数
     * @param refundAmount 区间内退款成功金额，元
     * @param walletBalance 全部钱包余额合计，元
     * @param walletRecharge 全部钱包累计充值合计，元
     * @param walletExpense 全部钱包累计净消费合计，元
     */
    public record Summary(
            long payCount,
            BigDecimal payAmount,
            long refundCount,
            BigDecimal refundAmount,
            BigDecimal walletBalance,
            BigDecimal walletRecharge,
            BigDecimal walletExpense) {}
}
