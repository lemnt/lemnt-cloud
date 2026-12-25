package com.lemnt.product.application.product.dto;

/** 当次处理结果，不代表响应到达时的实时库存。 */
public record ProductStockAdjustmentDTO(
        String requestNo,
        Long spuId,
        Long skuId,
        boolean applied,
        Integer resultingStock,
        String message) {}
