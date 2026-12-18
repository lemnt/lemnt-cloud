package com.lemnt.order.application.brokerage.executor;

import com.lemnt.order.application.brokerage.cmd.BrokerageBindCmd;
import com.lemnt.order.application.brokerage.service.BrokerageService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 会员绑定推广员执行器。
 */
@Component
@RequiredArgsConstructor
public class BrokerageBindCmdExe {
    private final BrokerageService service;

    public Boolean execute(BrokerageBindCmd cmd) {
        return service.bind(cmd.memberId(), cmd.bindUserId());
    }
}
