package com.lemnt.promotion.application.promotion.dto;

import java.io.Serializable;
import java.time.LocalDateTime;

/** 已发布装修模板版本的历史元数据。 */
public record DiyReleaseVersionDTO(
        Long id, Integer version, LocalDateTime publishedTime, Boolean active)
        implements Serializable {}
