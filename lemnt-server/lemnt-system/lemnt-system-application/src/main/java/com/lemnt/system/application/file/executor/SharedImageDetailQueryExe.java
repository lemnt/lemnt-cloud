package com.lemnt.system.application.file.executor;

import com.lemnt.system.application.file.dto.SharedImageDTO;
import com.lemnt.system.application.file.qry.SharedImageDetailQry;
import com.lemnt.system.application.file.service.SharedImageService;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class SharedImageDetailQueryExe {
    private final SharedImageService service;

    public SharedImageDTO execute(SharedImageDetailQry c) {
        return service.select(c.operator(), c.id());
    }
}
