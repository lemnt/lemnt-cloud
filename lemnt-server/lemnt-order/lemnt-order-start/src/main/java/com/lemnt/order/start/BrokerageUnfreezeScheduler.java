package com.lemnt.order.start;

import com.lemnt.order.application.brokerage.service.BrokerageService;

import com.xxl.job.core.handler.annotation.XxlJob;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * 到期佣金解冻任务，单条失败由下一次调度继续重试。
 */
@Component
public class BrokerageUnfreezeScheduler {
    private static final Logger LOG = LoggerFactory.getLogger(BrokerageUnfreezeScheduler.class);
    private final BrokerageService service;

    public BrokerageUnfreezeScheduler(BrokerageService service) {
        this.service = service;
    }

    @XxlJob("orderUnfreeze")
    public void unfreeze() {
        try {
            service.unfreezeDue(50);
        } catch (RuntimeException error) {
            LOG.error("Failed to unfreeze brokerage records", error);
        }
    }
}
