package com.lemnt.promotion.application.promotion.executor;

import com.lemnt.promotion.application.promotion.cmd.DiyTemplateRollbackCmd;
import com.lemnt.promotion.application.promotion.service.DiyDecorationService;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class DiyTemplateRollbackCmdExe {
    private final DiyDecorationService service;

    public Boolean execute(DiyTemplateRollbackCmd cmd) {
        return service.rollback(cmd.templateId(), cmd.versionId());
    }
}
