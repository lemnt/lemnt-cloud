package com.lemnt.product.domain.product.model;

/** 不可变人工库存调整台账；只记录实际可用库存，不参与订单预占。 */
public record ProductStockAdjustment(
        String requestNo,
        Long spuId,
        Long skuId,
        Long operatorId,
        int expectedStock,
        int delta,
        String reason,
        boolean applied,
        Integer resultingStock,
        String message) {}
