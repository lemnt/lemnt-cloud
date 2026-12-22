package com.lemnt.pay.adapter.job.payment;

import com.lemnt.pay.application.payment.service.PaymentRecoveryService;
import com.xxl.job.core.handler.annotation.XxlJob;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 独立检查渠道待确认款项，复用已提交资金事实的通知任务。
 */
@Component
@RequiredArgsConstructor
public class PaymentRecoveryScheduler {
    private final PaymentRecoveryService service;

    /** 查找渠道已支付但回调未到达的订单。 */
    @XxlJob("paySyncPayments")
    public void syncPayments() {
        service.syncPayments();
    }

    /** 处理到期的微信支付尝试。 */
    @XxlJob("payExpirePayments")
    public void expirePayments() {
        service.expirePayments();
    }

    /** 查询渠道仍待确认的原退款单。 */
    @XxlJob("paySyncRefunds")
    public void syncRefunds() {
        service.syncRefunds();
    }
}
