package com.lemnt.order.application.order.qry;

import java.io.Serializable;
import java.time.LocalDate;

/** 与后台订单列表同口径，但不包含分页参数。 */
public record OrderStatisticsQry(
        String orderNo,
        String status,
        Long memberId,
        LocalDate from,
        LocalDate to,
        String trackingNo,
        Integer deliveryType,
        String receiverName,
        String receiverMobile)
        implements Serializable {
    public OrderStatisticsQry(
            String orderNo, String status, Long memberId, LocalDate from, LocalDate to) {
        this(orderNo, status, memberId, from, to, null, null, null, null);
    }
}
