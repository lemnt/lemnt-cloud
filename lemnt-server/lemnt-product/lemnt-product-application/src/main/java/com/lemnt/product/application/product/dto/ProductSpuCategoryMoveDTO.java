package com.lemnt.product.application.product.dto;

public record ProductSpuCategoryMoveDTO(
        Long spuId, boolean applied, Long categoryId, String message) {}
