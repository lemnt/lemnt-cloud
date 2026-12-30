package com.lemnt.product.domain.product.model;

/** 创建请求占位及提交回执，保留初次成功的响应快照。 */
public record ProductSpuCreateReceipt(String fingerprint, ProductSpu result) {}
