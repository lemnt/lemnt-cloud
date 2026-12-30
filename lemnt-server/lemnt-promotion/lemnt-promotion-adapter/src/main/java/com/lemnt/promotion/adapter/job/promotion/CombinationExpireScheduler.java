package com.lemnt.promotion.adapter.job.promotion;

import com.lemnt.promotion.application.promotion.executor.CombinationExpireCmdExe;

import com.xxl.job.core.handler.annotation.XxlJob;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * 拼团过期调度；虚拟成团或整团失败由应用服务处理。
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class CombinationExpireScheduler {
    private final CombinationExpireCmdExe expire;

    @XxlJob("promotionExpireCombinations")
    public void expireCombinations() {
        try {
            var count = expire.execute();
            if (count > 0) {
                log.info("拼团过期处理完成, count={}", count);
            }
        } catch (RuntimeException exception) {
            log.error("拼团过期处理失败", exception);
            throw exception;
        }
    }
}
