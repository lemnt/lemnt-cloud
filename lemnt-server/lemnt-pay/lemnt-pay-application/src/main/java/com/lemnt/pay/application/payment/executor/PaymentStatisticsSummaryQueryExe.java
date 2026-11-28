package com.lemnt.pay.application.payment.executor;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.pay.application.payment.dto.PaymentStatisticsDTO;
import com.lemnt.pay.application.payment.qry.PaymentStatisticsQry;
import com.lemnt.pay.domain.payment.gateway.PaymentStatisticsGateway;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.time.temporal.ChronoUnit;

/**
 * 支付概览查询。
 */
@Component
@RequiredArgsConstructor
public class PaymentStatisticsSummaryQueryExe {

    private static final int MAX_DAYS = 366;

    private final PaymentStatisticsGateway paymentStatisticsGateway;

    /**
     * 区间跨度上限用于保护实时聚合；钱包三项不受区间影响。
     *
     * @param qry 统计区间
     * @return 支付概览
     */
    public PaymentStatisticsDTO execute(PaymentStatisticsQry qry) {
        if (qry == null || qry.from() == null || qry.until() == null) {
            throw new ServiceException("统计区间不能为空", 400);
        }
        if (!qry.until().isAfter(qry.from())) {
            throw new ServiceException("结束日期必须晚于开始日期", 400);
        }
        if (ChronoUnit.DAYS.between(qry.from(), qry.until()) > MAX_DAYS) {
            throw new ServiceException("统计区间不能超过366天", 400);
        }
        var value =
                paymentStatisticsGateway.summary(
                        qry.from().atStartOfDay(), qry.until().atStartOfDay());

        return new PaymentStatisticsDTO(
                value.payCount(),
                value.payAmount(),
                value.refundCount(),
                value.refundAmount(),
                value.walletBalance(),
                value.walletRecharge(),
                value.walletExpense());
    }
}
