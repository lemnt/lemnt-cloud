package com.lemnt.pay.infrastructure.paymentrefund.dataobject;

import java.math.BigDecimal;

/** 资金库聚合结果。 */
public record PaymentRefundOrderTotalDO(
        String orderNo, long refundCount, BigDecimal refundAmount) {}
