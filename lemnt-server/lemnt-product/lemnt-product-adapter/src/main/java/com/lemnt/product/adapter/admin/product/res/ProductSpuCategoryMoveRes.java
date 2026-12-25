package com.lemnt.product.adapter.admin.product.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;

@Schema(description = "商品分类移动处理结果")
public record ProductSpuCategoryMoveRes(
        @Schema(description = "商品SPU编号") Long spuId,
        @Schema(description = "是否成功达到目标分类") boolean applied,
        @Schema(description = "当次读取或更新后的分类编号") Long categoryId,
        @Schema(description = "处理结果说明") String message)
        implements Serializable {}
