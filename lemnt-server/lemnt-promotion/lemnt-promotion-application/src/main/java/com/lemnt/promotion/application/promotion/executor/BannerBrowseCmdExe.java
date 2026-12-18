package com.lemnt.promotion.application.promotion.executor;

import com.lemnt.promotion.application.promotion.service.BannerManagementService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Banner 点击量累加执行器。
 */
@Component
@RequiredArgsConstructor
public class BannerBrowseCmdExe {
    private final BannerManagementService service;

    public Boolean execute(Long id) {
        return service.addBrowseCount(id);
    }
}
