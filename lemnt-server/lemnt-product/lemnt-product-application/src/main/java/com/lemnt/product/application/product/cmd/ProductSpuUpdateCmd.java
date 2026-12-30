package com.lemnt.product.application.product.cmd;

import com.lemnt.product.domain.product.model.ProductSku;

import com.lemnt.product.domain.product.model.ProductParameter;

import java.io.Serializable;
import java.util.List;

/** 商品SPU更新命令。 */
public record ProductSpuUpdateCmd(
        Long id,
        Long editVersion,
        List<Long> removedSkuIds,
        String name,
        Long categoryId,
        Long brandId,
        String description,
        String image,
        List<ProductSku> skus,
        List<Integer> deliveryTypes,
        Long deliveryTemplateId,
        String keyword,
        String introduction,
        List<String> sliderPicUrls,
        Integer sort,
        Integer virtualSalesCount,
        Boolean specType,
        Integer giveIntegral,
        Boolean subCommissionType,
        List<ProductParameter> parameters)
        implements Serializable {}
