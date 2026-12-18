package com.lemnt.order.application.brokerage.executor;

import com.lemnt.order.application.brokerage.service.BrokerageService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 手动触发到期佣金解冻执行器。
 */
@Component
@RequiredArgsConstructor
public class BrokerageUnfreezeCmdExe {
    private final BrokerageService service;

    public int execute(int limit) {
        return service.unfreezeDue(limit);
    }
}
