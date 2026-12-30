package com.lemnt.system.application.file.executor;

import com.lemnt.system.application.file.cmd.SharedImageArchiveCmd;
import com.lemnt.system.application.file.service.SharedImageService;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class SharedImageArchiveCmdExe {
    private final SharedImageService service;

    public boolean execute(SharedImageArchiveCmd c) {
        return service.archive(c.operator(), c.id(), c.restore());
    }
}
