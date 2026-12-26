package com.lemnt.product.adapter.admin.product.converter;

import com.lemnt.product.adapter.admin.product.req.*;
import com.lemnt.product.application.product.cmd.*;
import com.lemnt.product.application.product.qry.ProductSpuPageQry;
import com.lemnt.product.domain.product.model.ProductSku;
import com.lemnt.product.domain.product.model.ProductSkuSpec;

/** 目录请求转换器。 */
public final class ProductCatalogReqConverter {
    private ProductCatalogReqConverter() {}

    /** 新商品和新增规格允许省略编码，原有规格仍按原编码校验。 */
    private static String code(String value, String prefix) {
        return value == null || value.isBlank()
                ? prefix + java.util.UUID.randomUUID().toString().replace("-", "")
                : value;
    }

    /** 分类。 */
    public static ProductCategorySaveCmd category(Long id, ProductCategorySaveReq req) {
        return new ProductCategorySaveCmd(
                id, req.parentId(), req.name(), req.picUrl(), req.sort(), req.status());
    }

    /** 品牌。 */
    public static ProductBrandSaveCmd brand(Long id, ProductBrandSaveReq req) {
        return new ProductBrandSaveCmd(
                id, req.name(), req.picUrl(), req.description(), req.sort(), req.status());
    }

    /** 创建。 */
    public static ProductSpuCreateCmd create(ProductSpuCreateReq req) {
        return new ProductSpuCreateCmd(
                code(req.code(), "SPU"),
                req.name(),
                req.categoryId(),
                req.brandId(),
                req.description(),
                req.image(),
                req.skus().stream()
                        .map(
                                s ->
                                        new ProductSpuCreateCmd.ProductSkuDraft(
                                                code(s.code(), "SKU"),
                                                s.name(),
                                                s.price(),
                                                s.stock(),
                                                s.image(),
                                                s.specs() == null
                                                        ? null
                                                        : s.specs().stream()
                                                                .map(
                                                                        property ->
                                                                                new ProductSpuCreateCmd
                                                                                        .ProductSkuDraft
                                                                                        .Spec(
                                                                                        property
                                                                                                .specId(),
                                                                                        property
                                                                                                .specName(),
                                                                                        property
                                                                                                .specValueId(),
                                                                                        property
                                                                                                .specValueName()))
                                                                .toList(),
                                                s.weight(),
                                                s.volume(),
                                                s.marketPrice(),
                                                s.costPrice(),
                                                s.barCode(),
                                                s.firstBrokeragePrice(),
                                                s.secondBrokeragePrice()))
                        .toList(),
                req.deliveryTypes(),
                req.deliveryTemplateId(),
                req.keyword() == null || req.keyword().isBlank() ? req.name() : req.keyword(),
                req.introduction(),
                req.sliderPicUrls(),
                req.sort(),
                req.virtualSalesCount(),
                req.specType(),
                req.giveIntegral(),
                req.subCommissionType());
    }

    /** 更新。 */
    public static ProductSpuUpdateCmd update(Long id, ProductSpuUpdateReq req) {
        return new ProductSpuUpdateCmd(
                id,
                req.name(),
                req.categoryId(),
                req.brandId(),
                req.description(),
                req.image(),
                req.skus().stream()
                        .map(
                                sku ->
                                        new ProductSku(
                                                sku.id(),
                                                id,
                                                sku.id() == null
                                                        ? code(sku.code(), "SKU")
                                                        : sku.code(),
                                                sku.name(),
                                                sku.price(),
                                                sku.stock(),
                                                sku.image(),
                                                sku.specs() == null
                                                        ? null
                                                        : sku.specs().stream()
                                                                .map(
                                                                        property ->
                                                                                new ProductSkuSpec(
                                                                                        property
                                                                                                .specId(),
                                                                                        property
                                                                                                .specName(),
                                                                                        property
                                                                                                .specValueId(),
                                                                                        property
                                                                                                .specValueName()))
                                                                .toList(),
                                                "ON_SHELF",
                                                sku.weight(),
                                                sku.volume(),
                                                sku.marketPrice(),
                                                sku.costPrice(),
                                                sku.barCode(),
                                                null,
                                                sku.firstBrokeragePrice(),
                                                sku.secondBrokeragePrice()))
                        .toList(),
                req.deliveryTypes(),
                req.deliveryTemplateId(),
                req.keyword() == null || req.keyword().isBlank() ? req.name() : req.keyword(),
                req.introduction(),
                req.sliderPicUrls(),
                req.sort(),
                req.virtualSalesCount(),
                req.specType(),
                req.giveIntegral(),
                req.subCommissionType());
    }

    /** 转换分页查询或分页响应。 */
    public static ProductSpuPageQry page(ProductSpuPageReq req) {
        return new ProductSpuPageQry(
                req.name(),
                req.keyword(),
                req.status(),
                req.pageNum(),
                req.pageSize(),
                req.categoryId(),
                req.brandId(),
                req.stockStatus());
    }

    /** 上架状态。 */
    public static ProductSpuShelfCmd shelf(Long id, ProductSpuShelfReq req) {
        return new ProductSpuShelfCmd(id, req.onShelf());
    }

    /** 分类。 */
    public static ProductCategorySaveCmd category(Long id, MallCategoryCreateReq req) {
        return new ProductCategorySaveCmd(
                id, req.parentId(), req.name(), req.picUrl(), req.sort(), req.status());
    }

    /** 分类。 */
    public static ProductCategorySaveCmd category(Long id, MallCategoryUpdateReq req) {
        return new ProductCategorySaveCmd(
                id, req.parentId(), req.name(), req.picUrl(), req.sort(), req.status());
    }

    /** 品牌。 */
    public static ProductBrandSaveCmd brand(Long id, MallBrandCreateReq req) {
        return new ProductBrandSaveCmd(
                id, req.name(), req.picUrl(), req.description(), req.sort(), req.status());
    }

    /** 品牌。 */
    public static ProductBrandSaveCmd brand(Long id, MallBrandUpdateReq req) {
        return new ProductBrandSaveCmd(
                id, req.name(), req.picUrl(), req.description(), req.sort(), req.status());
    }
}
