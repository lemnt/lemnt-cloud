package com.lemnt.promotion.application.promotion.executor;

import com.lemnt.promotion.application.promotion.service.SeckillConfigManagementService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 秒杀时段状态修改执行器。
 */
@Component
@RequiredArgsConstructor
public class SeckillConfigStatusCmdExe {
    private final SeckillConfigManagementService service;

    public Boolean execute(Long id, Integer status) {
        return service.updateStatus(id, status);
    }
}
