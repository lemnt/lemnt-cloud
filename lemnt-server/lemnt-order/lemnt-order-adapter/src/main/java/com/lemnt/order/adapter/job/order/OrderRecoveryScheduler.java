package com.lemnt.order.adapter.job.order;

import com.lemnt.order.application.order.service.OrderRecoveryService;

import com.xxl.job.core.handler.annotation.XxlJob;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * 在 XXL-JOB 确认切流后启用，旧服务仍是写入方时不得并行恢复业务。
 */
@Component
@RequiredArgsConstructor
public class OrderRecoveryScheduler {
    private final OrderRecoveryService service;

    @XxlJob("orderRecovery")
    public void execute() {
        service.execute();
    }

    /** 死信或长时间断连后，按业务回执核对关单和售后。 */
    @XxlJob("orderEffectRecovery")
    public void recoverEffects() {
        service.recoverEffects();
    }
}
