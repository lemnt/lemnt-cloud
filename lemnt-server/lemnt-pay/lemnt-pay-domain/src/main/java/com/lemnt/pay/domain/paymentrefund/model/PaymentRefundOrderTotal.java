package com.lemnt.pay.domain.paymentrefund.model;

import java.math.BigDecimal;

/** 成功退款按原订单归组。 */
public record PaymentRefundOrderTotal(String orderNo, long refundCount, BigDecimal refundAmount) {}
