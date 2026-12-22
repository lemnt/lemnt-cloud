package com.lemnt.order.adapter.job.brokerage;

import com.lemnt.order.application.brokerage.service.BrokerageService;
import com.xxl.job.core.handler.annotation.XxlJob;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * 到期佣金解冻任务，单条失败由下一次调度继续重试。
 */
@Slf4j
@Component
public class BrokerageUnfreezeScheduler {
    private final BrokerageService service;

    public BrokerageUnfreezeScheduler(BrokerageService service) {
        this.service = service;
    }

    @XxlJob("orderUnfreeze")
    public void unfreeze() {
        try {
            service.unfreezeDue(50);
        } catch (RuntimeException error) {
            log.error("Failed to unfreeze brokerage records", error);
        }
    }
}
