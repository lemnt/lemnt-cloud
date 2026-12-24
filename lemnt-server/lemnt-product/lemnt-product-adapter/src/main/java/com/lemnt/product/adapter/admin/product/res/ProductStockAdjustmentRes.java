package com.lemnt.product.adapter.admin.product.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;

@Schema(description = "人工库存调整处理结果")
public record ProductStockAdjustmentRes(
        @Schema(description = "原请求编号") String requestNo,
        @Schema(description = "商品SPU编号") Long spuId,
        @Schema(description = "商品SKU编号") Long skuId,
        @Schema(description = "是否成功调整") boolean applied,
        @Schema(description = "当次处理后的库存，不是当前实时库存") Integer resultingStock,
        @Schema(description = "处理结果说明") String message)
        implements Serializable {}
