package com.lemnt.order.application.brokerage.executor;

import com.lemnt.order.application.brokerage.cmd.BrokerageEnabledCmd;
import com.lemnt.order.application.brokerage.service.BrokerageService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 分销资格开关执行器。
 */
@Component
@RequiredArgsConstructor
public class BrokerageEnabledCmdExe {
    private final BrokerageService service;

    public Boolean execute(BrokerageEnabledCmd cmd) {
        return service.setEnabled(cmd.memberId(), cmd.enabled());
    }
}
