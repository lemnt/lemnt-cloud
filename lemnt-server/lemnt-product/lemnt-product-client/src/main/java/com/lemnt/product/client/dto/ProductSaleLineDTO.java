package com.lemnt.product.client.dto;

import java.io.Serializable;

/**
 * 支付成功后的销量确认行。
 *
 * @param skuId 商品SKU编号
 * @param quantity 本次支付件数
 */
public record ProductSaleLineDTO(Long skuId, Integer quantity) implements Serializable {}
