package com.lemnt.promotion.adapter.job.promotion;

import com.lemnt.promotion.application.promotion.service.FailedGroupDispatchService;
import com.xxl.job.core.handler.annotation.XxlJob;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class FailedGroupRefundScheduler {
    private final FailedGroupDispatchService jobs;

    @XxlJob("promotionFailedGroupRefund")
    public void advance() {
        jobs.execute();
    }
}
