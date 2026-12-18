package com.lemnt.promotion.application.promotion.executor;

import com.lemnt.promotion.application.promotion.service.CombinationActivityManagementService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 拼团活动删除执行器。
 */
@Component
@RequiredArgsConstructor
public class CombinationActivityDeleteCmdExe {
    private final CombinationActivityManagementService service;

    public Boolean execute(Long id) {
        return service.delete(id);
    }
}
