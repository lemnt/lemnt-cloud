package com.lemnt.order.adapter.job.brokerage;

import com.lemnt.order.application.brokerage.service.BrokerageService;
import com.xxl.job.core.handler.annotation.XxlJob;
import org.springframework.stereotype.Component;

/**
 * 到期佣金解冻任务，单条失败由下一次调度继续重试。
 */
@Component
public class BrokerageUnfreezeScheduler {
    private final BrokerageService service;

    public BrokerageUnfreezeScheduler(BrokerageService service) {
        this.service = service;
    }

    @XxlJob("orderUnfreeze")
    public void unfreeze() {
        service.unfreezeDue(50);
    }
}
