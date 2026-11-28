package com.lemnt.pay.domain.payment.gateway;

import com.lemnt.pay.domain.payment.model.PaymentStatistics;

import java.time.LocalDateTime;

/**
 * 支付统计存储边界，实时聚合，不落统计表。
 *
 * <p>区间左闭右开。
 */
public interface PaymentStatisticsGateway {

    /**
     * 支付成功与退款成功按创建时间归期，钱包三项取全量快照。
     */
    PaymentStatistics.Summary summary(LocalDateTime from, LocalDateTime until);
}
