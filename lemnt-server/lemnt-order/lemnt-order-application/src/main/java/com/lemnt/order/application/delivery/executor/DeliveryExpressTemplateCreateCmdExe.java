package com.lemnt.order.application.delivery.executor;

import com.lemnt.order.application.delivery.cmd.DeliveryExpressTemplateCreateCmd;
import com.lemnt.order.application.delivery.service.DeliveryManagementService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 配送新增执行器。
 */
@Component
@RequiredArgsConstructor
public class DeliveryExpressTemplateCreateCmdExe {
    private final DeliveryManagementService service;

    /**
     * 执行配送操作。
     */
    public Long execute(DeliveryExpressTemplateCreateCmd cmd) {
        return service.createTemplate(cmd);
    }
}
