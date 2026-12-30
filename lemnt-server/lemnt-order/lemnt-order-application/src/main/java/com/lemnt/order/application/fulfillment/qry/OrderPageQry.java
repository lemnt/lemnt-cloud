package com.lemnt.order.application.fulfillment.qry;

import java.io.Serializable;
import java.time.LocalDate;

/** 订单分页查询。 */
public record OrderPageQry(
        String orderNo,
        String status,
        Long memberId,
        LocalDate from,
        LocalDate to,
        int pageNum,
        int pageSize,
        String trackingNo,
        Integer deliveryType,
        String receiverName,
        String receiverMobile)
        implements Serializable {
    public OrderPageQry(
            String orderNo,
            String status,
            Long memberId,
            LocalDate from,
            LocalDate to,
            int pageNum,
            int pageSize) {
        this(orderNo, status, memberId, from, to, pageNum, pageSize, null, null, null, null);
    }

    public OrderPageQry(String orderNo, String status, int pageNum, int pageSize) {
        this(orderNo, status, null, null, null, pageNum, pageSize);
    }
}
