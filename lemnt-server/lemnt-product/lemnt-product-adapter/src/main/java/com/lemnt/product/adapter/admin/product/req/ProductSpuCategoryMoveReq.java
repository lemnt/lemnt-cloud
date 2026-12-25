package com.lemnt.product.adapter.admin.product.req;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.io.Serializable;

@Schema(description = "单商品分类移动请求")
public record ProductSpuCategoryMoveReq(
        @Schema(description = "预览时的分类编号") @NotNull @Positive Long expectedCategoryId,
        @Schema(description = "目标启用分类编号") @NotNull @Positive Long targetCategoryId)
        implements Serializable {}
