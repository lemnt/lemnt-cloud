package com.lemnt.promotion.application.promotion.executor;

import com.lemnt.promotion.application.promotion.service.CombinationRecordService;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * 拼团过期处理执行器。
 */
@Component
@RequiredArgsConstructor
public class CombinationExpireCmdExe {
    private final CombinationRecordService service;

    public int execute() {
        int handled = 0, failures = 0;
        for (var head : service.expiredCandidates()) {
            try {
                if (service.expireHead(head)) handled++;
            } catch (RuntimeException error) {
                failures++;
            }
        }
        if (failures > 0) throw new IllegalStateException("有 " + failures + " 个到期团需核对或重试");
        return handled;
    }
}
