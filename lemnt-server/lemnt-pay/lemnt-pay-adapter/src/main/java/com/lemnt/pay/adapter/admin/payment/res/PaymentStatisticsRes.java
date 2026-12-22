package com.lemnt.pay.adapter.admin.payment.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;

/**
 * 支付概览响应。
 *
 * <p>金额字符串输出，单位元，避免前端数值精度丢失，与支付到账趋势接口一致。
 */
@Schema(description = "支付概览")
public record PaymentStatisticsRes(
        @Schema(description = "区间内支付成功笔数") long payCount,
        @Schema(description = "区间内支付成功金额，元") String payAmount,
        @Schema(description = "区间内退款成功笔数") long refundCount,
        @Schema(description = "区间内退款成功金额，元") String refundAmount,
        @Schema(description = "全部钱包余额合计，元，不受区间影响") String walletBalance,
        @Schema(description = "全部钱包累计充值合计，元") String walletRecharge,
        @Schema(description = "全部钱包累计净消费合计，元") String walletExpense)
        implements Serializable {}
