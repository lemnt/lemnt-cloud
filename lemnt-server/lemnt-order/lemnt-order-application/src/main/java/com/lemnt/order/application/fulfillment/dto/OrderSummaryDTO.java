package com.lemnt.order.application.fulfillment.dto;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 订单汇总数据传输对象。
 */
public record OrderSummaryDTO(
        String orderNo,
        Long memberId,
        BigDecimal totalAmount,
        String status,
        LocalDateTime createTime,
        boolean activeRefund,
        boolean partialRefund,
        Boolean commentStatus,
        Integer deliveryType,
        String carrierCode,
        String trackingNo,
        LocalDateTime shippedAt,
        LocalDateTime receivedAt)
        implements Serializable {}
