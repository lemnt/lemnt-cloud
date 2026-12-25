package com.lemnt.pay.client.dto;

import java.io.Serializable;
import java.math.BigDecimal;

/** 某业务订单的成功退款笔数与金额，包含所有成功交易。 */
public record PaymentRefundOrderTotalDTO(String orderNo, long refundCount, BigDecimal refundAmount)
        implements Serializable {}
