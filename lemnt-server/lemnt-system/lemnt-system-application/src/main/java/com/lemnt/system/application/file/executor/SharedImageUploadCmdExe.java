package com.lemnt.system.application.file.executor;

import com.lemnt.system.application.file.cmd.SharedImageUploadCmd;
import com.lemnt.system.application.file.dto.SharedImageDTO;
import com.lemnt.system.application.file.service.SharedImageService;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

import java.io.IOException;

@Component
@RequiredArgsConstructor
public class SharedImageUploadCmdExe {
    private final SharedImageService service;

    public SharedImageDTO execute(SharedImageUploadCmd c) throws IOException {
        return service.upload(c.operator(), c.name(), c.data());
    }
}
