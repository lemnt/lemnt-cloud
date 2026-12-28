package com.lemnt.order.domain.aftersale.model;

import java.time.LocalDateTime;

/** 售后查询范围，会员端的会员编号始终来自当前会话。 */
public record AfterSaleFilter(
        String orderNo,
        String status,
        Long memberId,
        String refundNo,
        LocalDateTime requestedFrom,
        LocalDateTime requestedBefore,
        int offset,
        int limit) {}
