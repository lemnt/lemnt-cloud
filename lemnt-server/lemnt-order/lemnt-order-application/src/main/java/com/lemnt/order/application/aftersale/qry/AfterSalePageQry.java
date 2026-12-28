package com.lemnt.order.application.aftersale.qry;

import java.io.Serializable;
import java.time.LocalDate;

/**
 * 售后分页查询。
 */
public record AfterSalePageQry(
        String orderNo,
        String refundNo,
        Long memberId,
        LocalDate from,
        LocalDate to,
        String status,
        int pageNum,
        int pageSize)
        implements Serializable {}
