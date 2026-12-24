package com.lemnt.order.domain.paymentrefund.model;

import java.math.BigDecimal;

/** 由支付服务按业务订单号返回的成功退款汇总。 */
public record PaymentRefundOrderTotal(String orderNo, long refundCount, BigDecimal refundAmount) {}
