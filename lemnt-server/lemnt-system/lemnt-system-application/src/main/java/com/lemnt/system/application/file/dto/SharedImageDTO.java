package com.lemnt.system.application.file.dto;

import java.io.Serializable;
import java.time.LocalDateTime;

public record SharedImageDTO(
        String id,
        String name,
        String url,
        String type,
        int size,
        LocalDateTime createdAt,
        boolean mine)
        implements Serializable {}
