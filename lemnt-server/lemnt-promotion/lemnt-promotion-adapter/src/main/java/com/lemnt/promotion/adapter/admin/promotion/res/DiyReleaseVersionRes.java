package com.lemnt.promotion.adapter.admin.promotion.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;
import java.time.LocalDateTime;

@Schema(description = "装修模板发布版本")
public record DiyReleaseVersionRes(
        @Schema(description = "版本编号（十进制字符串）") String id,
        @Schema(description = "版本序号") Integer version,
        @Schema(description = "发布时间") LocalDateTime publishedTime,
        @Schema(description = "当前是否启用") Boolean active)
        implements Serializable {}
