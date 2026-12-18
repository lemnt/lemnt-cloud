package com.lemnt.promotion.application.promotion.executor;

import com.lemnt.promotion.application.promotion.dto.AppRewardActivityDTO;
import com.lemnt.promotion.application.promotion.service.AppPromotionHubService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 小程序满减送详情执行器。
 */
@Component
@RequiredArgsConstructor
public class AppRewardDetailQueryExe {
    private final AppPromotionHubService service;

    public AppRewardActivityDTO execute(Long id) {
        return service.reward(id);
    }
}
