package com.lemnt.promotion.application.promotion.executor;

import com.lemnt.promotion.application.promotion.service.SeckillActivityManagementService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 秒杀活动关闭执行器。
 */
@Component
@RequiredArgsConstructor
public class SeckillActivityCloseCmdExe {
    private final SeckillActivityManagementService service;

    public Boolean execute(Long id) {
        return service.close(id);
    }
}
