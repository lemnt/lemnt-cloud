package com.lemnt.product.domain.product.model;

/**
 * 分类。
 */
public record ProductCategory(
        Long id, Long parentId, String name, String picUrl, Integer sort, String status) {}
