package com.lemnt.product.application.product.dto;

import java.io.Serializable;
import java.time.LocalDateTime;
import java.util.List;

/** 商品SPU数据传输对象。 */
public record ProductSpuDTO(
        Long id,
        String code,
        String name,
        Long categoryId,
        Long brandId,
        String description,
        String image,
        String status,
        List<ProductSkuDTO> skus,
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
        Integer salesCount,
        LocalDateTime createTime,
        Long editVersion,
        List<ProductParameterDTO> parameters)
        implements Serializable {
    /** 历史写入调用保持原契约，统计元数据只从读取模型获取。 */
    public ProductSpuDTO(
            Long id,
            String code,
            String name,
            Long categoryId,
            Long brandId,
            String description,
            String image,
            String status,
            List<ProductSkuDTO> skus,
            List<Integer> deliveryTypes,
            Long deliveryTemplateId,
            String keyword,
            String introduction,
            List<String> sliderPicUrls,
            Integer sort,
            Integer virtualSalesCount,
            Boolean specType,
            Integer giveIntegral,
            Boolean subCommissionType) {
        this(
                id,
                code,
                name,
                categoryId,
                brandId,
                description,
                image,
                status,
                skus,
                deliveryTypes,
                deliveryTemplateId,
                keyword,
                introduction,
                sliderPicUrls,
                sort,
                virtualSalesCount,
                specType,
                giveIntegral,
                subCommissionType,
                null,
                null,
                null,
                null);
    }

    /** 兼容旧调用，新增字段保持未知。 */
    public ProductSpuDTO(
            Long id,
            String code,
            String name,
            Long categoryId,
            Long brandId,
            String description,
            String image,
            String status,
            List<ProductSkuDTO> skus,
            List<Integer> deliveryTypes,
            Long deliveryTemplateId,
            String keyword,
            String introduction,
            List<String> sliderPicUrls,
            Integer sort) {
        this(
                id,
                code,
                name,
                categoryId,
                brandId,
                description,
                image,
                status,
                skus,
                deliveryTypes,
                deliveryTemplateId,
                keyword,
                introduction,
                sliderPicUrls,
                sort,
                null,
                null,
                null,
                null);
    }

    /**
     * 历史快照缺少配送字段，读取时保留未配置状态。
     */
    public ProductSpuDTO(
            Long id,
            String code,
            String name,
            Long categoryId,
            Long brandId,
            String description,
            String image,
            String status,
            List<ProductSkuDTO> skus) {
        this(
                id,
                code,
                name,
                categoryId,
                brandId,
                description,
                image,
                status,
                skus,
                List.of(),
                null,
                null,
                null,
                null,
                null);
    }
}
