package com.lemnt.product.adapter.admin.product.converter;

import com.alibaba.fastjson2.JSON;
import com.lemnt.product.adapter.admin.product.req.*;
import com.lemnt.product.application.product.cmd.*;
import com.lemnt.product.application.product.qry.ProductSpuPageQry;
import com.lemnt.product.domain.product.model.ProductParameter;
import com.lemnt.product.domain.product.model.ProductSku;
import com.lemnt.product.domain.product.model.ProductSkuSpec;

import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.safety.Safelist;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

/** 目录请求转换器。 */
public final class ProductCatalogReqConverter {
    private ProductCatalogReqConverter() {}

    /** 新商品和新增规格允许省略编码，原有规格仍按原编码校验。 */
    private static String code(String value, String prefix) {
        return value == null || value.isBlank()
                ? prefix + java.util.UUID.randomUUID().toString().replace("-", "")
                : value;
    }

    /** 仅允许图文编辑器需要的标签。保留历史纯文本的换行，按 MySQL TEXT 字节上限校验。 */
    private static String detail(String value) {
        if (value == null) {
            return null;
        }
        if (value.matches("(?is).*<[a-z][^>]*>.*")) {
            Safelist tags = Safelist.basic()
                    .addTags("img", "h1", "h2", "h3")
                    .addAttributes("img", "src", "alt")
                    .addProtocols("img", "src", "http", "https");
            value = Jsoup.clean(value, "", tags, new Document.OutputSettings().prettyPrint(false));
        }
        if (value.getBytes(StandardCharsets.UTF_8).length > 65535) {
            throw new IllegalArgumentException("商品详情超过 65535 字节，请精简正文");
        }
        return value;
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
    public static ProductSpuCreateCmd create(Long operatorId, ProductSpuCreateReq req) {
        return new ProductSpuCreateCmd(
                operatorId,
                req.requestNo(),
                createFingerprint(req),
                req.virtualSalesCount() == null || req.virtualSalesCount() == 0
                        ? createFingerprint(req.withLegacySalesDefault(req.virtualSalesCount() == null ? 0 : null))
                        : null,
                code(req.code(), "SPU"),
                req.name(),
                req.categoryId(),
                req.brandId(),
                detail(req.description()),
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
                                                s.secondBrokeragePrice(),
                                                s.visible(),
                                                s.defaultSelected()))
                        .toList(),
                req.deliveryTypes(),
                req.deliveryTemplateId(),
                req.keyword() == null || req.keyword().isBlank() ? req.name() : req.keyword(),
                req.introduction(),
                req.sliderPicUrls(),
                req.sort(),
                req.specType(),
                req.giveIntegral(),
                req.subCommissionType(),
                req.parameters() == null ? null : req.parameters().stream()
                        .map(p -> new ProductParameter(p.name(), p.value())).toList());
    }

    /** 在生成随机编码前对解析后的完整请求取摘要；同一编号不得替换为其他商品。 */
    private static String createFingerprint(ProductSpuCreateReq req) {
        try {
            return HexFormat.of()
                    .formatHex(MessageDigest.getInstance("SHA-256").digest(JSON.toJSONBytes(req)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** 更新。 */
    public static ProductSpuUpdateCmd update(Long id, ProductSpuUpdateReq req) {
        return new ProductSpuUpdateCmd(
                id,
                req.editVersion(),
                req.removedSkuIds(),
                req.name(),
                req.categoryId(),
                req.brandId(),
                detail(req.description()),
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
                                                sku.secondBrokeragePrice(),
                                                sku.visible(),
                                                sku.defaultSelected()))
                        .toList(),
                req.deliveryTypes(),
                req.deliveryTemplateId(),
                req.keyword() == null || req.keyword().isBlank() ? req.name() : req.keyword(),
                req.introduction(),
                req.sliderPicUrls(),
                req.sort(),
                req.specType(),
                req.giveIntegral(),
                req.subCommissionType(),
                req.parameters() == null ? null : req.parameters().stream()
                        .map(p -> new ProductParameter(p.name(), p.value())).toList());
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
