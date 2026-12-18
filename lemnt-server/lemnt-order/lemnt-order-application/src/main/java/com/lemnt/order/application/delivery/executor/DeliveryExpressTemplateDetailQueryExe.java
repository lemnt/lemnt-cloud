package com.lemnt.order.application.delivery.executor;

import com.lemnt.order.application.delivery.dto.DeliveryExpressTemplateDetailDTO;
import com.lemnt.order.application.delivery.service.DeliveryManagementService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 配送详情执行器。
 */
@Component
@RequiredArgsConstructor
public class DeliveryExpressTemplateDetailQueryExe {
    private final DeliveryManagementService service;

    /**
     * 执行配送操作。
     */
    public DeliveryExpressTemplateDetailDTO execute(Long id) {
        return service.detail(id);
    }
}
