package com.lemnt.promotion.application.promotion.executor;

import com.lemnt.promotion.application.promotion.service.SeckillConfigManagementService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 秒杀时段删除执行器。
 */
@Component
@RequiredArgsConstructor
public class SeckillConfigDeleteCmdExe {
    private final SeckillConfigManagementService service;

    public Boolean execute(Long id) {
        return service.delete(id);
    }
}
