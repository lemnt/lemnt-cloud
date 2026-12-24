package com.lemnt.promotion.application.promotion.executor;

import com.lemnt.promotion.application.promotion.dto.DiyReleaseVersionDTO;
import com.lemnt.promotion.application.promotion.service.DiyDecorationService;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.util.List;

@Component
@RequiredArgsConstructor
public class DiyTemplateVersionsQueryExe {
    private final DiyDecorationService service;

    public List<DiyReleaseVersionDTO> execute(Long id) {
        return service.versions(id);
    }
}
