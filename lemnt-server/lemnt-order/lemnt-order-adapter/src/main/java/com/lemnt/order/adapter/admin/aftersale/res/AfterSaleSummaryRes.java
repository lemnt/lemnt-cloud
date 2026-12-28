package com.lemnt.order.adapter.admin.aftersale.res;

import java.math.BigDecimal;

/** 按售后单统计，已退款金额只包含完成退款的申请。 */
public record AfterSaleSummaryRes(
        long requestCount, BigDecimal requestAmount, long refundedCount, BigDecimal refundedAmount) {}
