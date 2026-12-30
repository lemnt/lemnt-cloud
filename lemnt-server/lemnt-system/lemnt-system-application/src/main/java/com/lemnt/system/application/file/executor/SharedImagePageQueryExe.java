package com.lemnt.system.application.file.executor;

import com.lemnt.common.domain.model.PageResult;
import com.lemnt.system.application.file.dto.SharedImageDTO;
import com.lemnt.system.application.file.qry.SharedImagePageQry;
import com.lemnt.system.application.file.service.SharedImageService;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class SharedImagePageQueryExe {
    private final SharedImageService service;

    public PageResult<SharedImageDTO> execute(SharedImagePageQry c) {
        return service.page(c.operator(), c.archived(), c.keyword(), c.pageNum(), c.pageSize());
    }
}
