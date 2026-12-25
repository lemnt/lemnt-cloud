package com.lemnt.promotion.domain.promotion.model;

import java.time.LocalDateTime;

/** 版本历史只返回元数据，不读取历史页面的完整属性。 */
public record DiyReleaseVersion(Long id, Integer version, LocalDateTime publishedTime) {}
