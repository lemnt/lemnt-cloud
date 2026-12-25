package com.lemnt.product.adapter.admin.product.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;
import java.util.List;

@Schema(description = "规格值批量摘要")
public record ProductSpecValueSummaryRes(
        @Schema(description = "规格项编号") Long specId,
        @Schema(description = "规格值真实总数") long valueCount,
        @Schema(description = "最多3个规格值名称预览") List<String> previewValues)
        implements Serializable {}
