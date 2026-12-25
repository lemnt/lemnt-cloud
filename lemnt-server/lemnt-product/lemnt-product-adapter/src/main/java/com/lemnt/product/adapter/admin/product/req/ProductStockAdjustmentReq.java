package com.lemnt.product.adapter.admin.product.req;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.io.Serializable;

@Schema(description = "单SKU人工库存调整请求")
public record ProductStockAdjustmentReq(
        @Schema(description = "原请求编号，重试不变") @NotBlank @Pattern(regexp = "[a-zA-Z0-9_-]{1,40}")
                String requestNo,
        @Schema(description = "预览时读取的可用库存") @NotNull @PositiveOrZero Integer expectedStock,
        @Schema(description = "增减件数，负数为减少") @NotNull Integer delta,
        @Schema(description = "调整原因") @NotBlank @Size(max = 200) String reason)
        implements Serializable {}
