package com.lemnt.promotion.domain.promotion.model;

import java.io.Serializable;
import java.time.LocalDateTime;
import java.util.List;

/** 装修模板草稿：属性为 JSON，最近启用时间为历史记录；当前状态仅由发布指针确定。 */
public record DiyTemplate(
        Long id,
        String name,
        LocalDateTime usedTime,
        String remark,
        List<String> previewPicUrls,
        String property)
        implements Serializable {
    public DiyTemplate {
        previewPicUrls = previewPicUrls == null ? List.of() : List.copyOf(previewPicUrls);
    }
}
