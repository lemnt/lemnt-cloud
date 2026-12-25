package com.lemnt.product.application.product.cmd;

import java.io.Serializable;

public record ProductSpuCategoryMoveCmd(Long spuId, Long expectedCategoryId, Long targetCategoryId)
        implements Serializable {}
