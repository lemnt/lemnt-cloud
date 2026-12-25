package com.lemnt.promotion.domain.promotion.model;

import java.time.LocalDateTime;
import java.util.List;

/** 已发布的不可变模板快照。版本编号与草稿模板编号分离。 */
public record DiyRelease(
        Long id,
        Long templateId,
        Integer version,
        LocalDateTime publishedTime,
        String name,
        String remark,
        List<String> previewPicUrls,
        String property) {
    public DiyRelease {
        previewPicUrls = previewPicUrls == null ? List.of() : List.copyOf(previewPicUrls);
    }
}
