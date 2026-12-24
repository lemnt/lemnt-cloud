package com.lemnt.promotion.application.promotion.executor;

import com.lemnt.common.domain.model.PageResult;
import com.lemnt.promotion.application.promotion.dto.RewardActivityDTO;
import com.lemnt.promotion.application.promotion.qry.RewardActivityPageQry;
import com.lemnt.promotion.application.promotion.service.ActivityManagementService;
import com.lemnt.promotion.domain.promotion.model.ActivityFilter;
import com.lemnt.promotion.domain.promotion.model.ActivityLifecycle;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 活动Page执行器。
 */
@Component
@RequiredArgsConstructor
public class RewardActivityPageQueryExe {
    private final ActivityManagementService service;

    public PageResult<RewardActivityDTO> execute(RewardActivityPageQry query) {
        return service.pageReward(
                new ActivityFilter(
                        query.name(),
                        query.status(),
                        query.lifecycle(),
                        ActivityLifecycle.now(),
                        query.pageNum(),
                        query.pageSize()));
    }
}
