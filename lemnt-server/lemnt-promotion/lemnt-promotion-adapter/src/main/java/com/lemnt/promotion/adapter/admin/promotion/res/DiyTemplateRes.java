package com.lemnt.promotion.adapter.admin.promotion.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;
import java.time.LocalDateTime;
import java.util.List;

/** 装修模板响应。 */
@Schema(description = "装修模板响应")
public record DiyTemplateRes(
        @Schema(description = "编号") Long id,
        @Schema(description = "名称") String name,
        @Schema(description = "是否当前生效，由发布版本指针确定") Boolean used,
        @Schema(description = "最近启用时间（切换模板后保留）") LocalDateTime usedTime,
        @Schema(description = "备注") String remark,
        @Schema(description = "预览图") List<String> previewPicUrls,
        @Schema(description = "JSON 属性") String property)
        implements Serializable {}
