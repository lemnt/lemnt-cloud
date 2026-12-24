package com.lemnt.product.application.product.cmd;

import java.io.Serializable;

public record ProductStockAdjustCmd(
        Long spuId,
        Long skuId,
        Long operatorId,
        String requestNo,
        Integer expectedStock,
        Integer delta,
        String reason)
        implements Serializable {}
