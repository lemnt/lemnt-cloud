package com.lemnt.pay.infrastructure.payment.gateway;

import com.lemnt.pay.domain.payment.gateway.PaymentStatisticsGateway;
import com.lemnt.pay.domain.payment.model.PaymentStatistics;
import com.lemnt.pay.infrastructure.payment.mapper.PaymentStatisticsMapper;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.time.LocalDateTime;

/**
 * 支付统计实时聚合实现。
 */
@Component
@RequiredArgsConstructor
public class PaymentStatisticsGatewayImpl implements PaymentStatisticsGateway {

    private final PaymentStatisticsMapper paymentStatisticsMapper;

    @Override
    public PaymentStatistics.Summary summary(LocalDateTime from, LocalDateTime until) {
        return paymentStatisticsMapper.summary(from, until);
    }
}
