package com.lemnt.pay.adapter.admin.payment.converter;

import com.lemnt.pay.adapter.admin.payment.req.PaymentStatisticsReq;
import com.lemnt.pay.adapter.admin.payment.res.PaymentStatisticsRes;
import com.lemnt.pay.application.payment.dto.PaymentStatisticsDTO;
import com.lemnt.pay.application.payment.qry.PaymentStatisticsQry;

import java.math.BigDecimal;

/**
 * 支付统计 HTTP 边界转换。
 *
 * <p>请求 {@code to} 含当天，展开为应用层右开区间；金额按两位小数字符串输出，空值按 0 处理。
 */
public final class PaymentStatisticsResConverter {

    private PaymentStatisticsResConverter() {}

    /**
     * 查询条件转换，结束日期后移一天以形成右开区间。
     */
    public static PaymentStatisticsQry toQry(PaymentStatisticsReq req) {
        return new PaymentStatisticsQry(req.from(), req.to().plusDays(1));
    }

    public static PaymentStatisticsRes toRes(PaymentStatisticsDTO dto) {
        return new PaymentStatisticsRes(
                dto.payCount(),
                amount(dto.payAmount()),
                dto.refundCount(),
                amount(dto.refundAmount()),
                amount(dto.walletBalance()),
                amount(dto.walletRecharge()),
                amount(dto.walletExpense()));
    }

    private static String amount(BigDecimal value) {
        return (value == null ? BigDecimal.ZERO : value).setScale(2).toPlainString();
    }
}
