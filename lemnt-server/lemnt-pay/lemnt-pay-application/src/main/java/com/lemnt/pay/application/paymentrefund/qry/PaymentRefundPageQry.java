package com.lemnt.pay.application.paymentrefund.qry;

import java.io.Serializable;

/** 支付退款分页查询。 */
public record PaymentRefundPageQry(
        String afterSaleNo,
        String paymentNo,
        String status,
        int pageNum,
        int pageSize,
        String refundNo,
        String orderNo,
        String channel)
        implements Serializable {}
