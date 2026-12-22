package com.lemnt.pay.adapter.job.payment;

import com.lemnt.pay.application.payment.service.PayNotifyTaskService;

import com.xxl.job.core.context.XxlJobHelper;
import com.xxl.job.core.handler.annotation.XxlJob;
import org.springframework.stereotype.Component;

/**
 * 支付结果派发任务重试调度，逐条隔离失败，不在此实现渠道调用。
 */
@Component
public class PayNotifyScheduler {
    private static final int BATCH = 50;

    private final PayNotifyTaskService service;

    public PayNotifyScheduler(PayNotifyTaskService service) {
        this.service = service;
    }

    /**
     * 扫描到期任务并重试，单条失败不影响本批其余任务。
     */
    @XxlJob("payRetry")
    public void retry() {
        var result = service.processDue(BATCH);
        XxlJobHelper.log("支付通知重试结果 " + result);
        if (result.failed() + result.exhausted() > 0) XxlJobHelper.handleFail(result.toString());
    }
}
