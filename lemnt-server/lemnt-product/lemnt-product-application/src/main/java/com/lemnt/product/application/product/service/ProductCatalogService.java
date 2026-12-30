package com.lemnt.product.application.product.service;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.product.domain.product.gateway.*;
import com.lemnt.product.domain.product.model.*;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

/**
 * ProductCatalogService 跨表应用编排，保持原有事务和锁顺序。
 */
@Component
@RequiredArgsConstructor
public class ProductCatalogService {
    private final ProductSpuGateway productSpuGateway;
    private final ProductSkuGateway productSkuGateway;
    private final ProductStockReservationGateway stockReservationGateway;
    private final ProductSpecGateway productSpecGateway;
    private final ProductSpecValueGateway productSpecValueGateway;

    /**
     * 创建商品主体、SKU 和属性，任一步失败整体回滚。
     */
    @Transactional(rollbackFor = Exception.class)
    public ProductSpu createSpu(ProductSpu input) {
        var value = ProductCatalogValidation.newSpu(resolveProperties(input));
        var saved = productSpuGateway.insertSpu(value);
        for (var sku : value.skus()) {
            productSkuGateway.insertSku(
                    new ProductSku(
                            null,
                            saved.id(),
                            sku.code(),
                            sku.name(),
                            sku.price(),
                            sku.stock(),
                            sku.image(),
                            sku.specs(),
                            sku.status(),
                            sku.weight(),
                            sku.volume(),
                            sku.marketPrice(),
                            sku.costPrice(),
                            sku.barCode(),
                            null,
                            sku.firstBrokeragePrice(),
                            sku.secondBrokeragePrice(),
                            sku.visible(),
                            sku.defaultSelected()));
        }
        return spu(saved.id());
    }

    /** 按 SPU 原子保存完整 SKU 集合；既有 SKU 可用库存必须通过独立库存调整命令。 */
    @Transactional(rollbackFor = Exception.class)
    public boolean updateSpu(ProductSpu input, Long expectedVersion, List<Long> removedSkuIds) {
        var value = resolveProperties(input);
        var original = productSpuGateway.lockSpu(value.id());
        if (original == null || "DELETED".equals(original.status())) {
            throw new IllegalArgumentException("商品不存在");
        }
        if (!Set.of("ON_SHELF", "OFF_SHELF").contains(original.status())) {
            throw new ServiceException("商品状态已变化，请重新读取后编辑", 409);
        }
        if (expectedVersion == null || !expectedVersion.equals(original.editVersion())) {
            throw new ServiceException("商品已被修改，请重新读取后编辑", 409);
        }
        var existing = productSkuGateway.catalogSkus(value.id());
        var retainedIds =
                value.skus().stream()
                        .map(ProductSku::id)
                        .filter(Objects::nonNull)
                        .collect(Collectors.toSet());
        var actualRemovals =
                existing.stream()
                        .map(ProductSku::id)
                        .filter(id -> !retainedIds.contains(id))
                        .collect(Collectors.toSet());
        if (removedSkuIds == null
                || new HashSet<>(removedSkuIds).size() != removedSkuIds.size()
                || !actualRemovals.equals(new HashSet<>(removedSkuIds))) {
            throw new ServiceException("SKU 移除清单已变化，请重新读取并确认", 409);
        }
        var previous = existing.stream().collect(Collectors.toMap(ProductSku::id, sku -> sku));
        var rows = value.skus().stream().map(sku -> sku.resolveDisplay(previous.get(sku.id()))).toList();
        // 内部历史调用未携带经营字段时保留原配置；HTTP编辑请求要求显式填写。
        value =
                new ProductSpu(
                        value.id(),
                        value.code(),
                        value.name(),
                        value.categoryId(),
                        value.brandId(),
                        value.description(),
                        value.image(),
                        value.status(),
                        rows,
                        value.deliveryTypes(),
                        value.deliveryTemplateId(),
                        value.keyword() == null ? original.keyword() : value.keyword(),
                        value.introduction() == null
                                ? original.introduction()
                                : value.introduction(),
                        value.sliderPicUrls() == null
                                ? original.sliderPicUrls()
                                : value.sliderPicUrls(),
                        value.sort() == null ? original.sort() : value.sort(),
                        value.virtualSalesCount() == null
                                ? original.virtualSalesCount()
                                : value.virtualSalesCount(),
                        value.specType() == null ? original.specType() : value.specType(),
                        value.giveIntegral() == null
                                ? original.giveIntegral()
                                : value.giveIntegral(),
                        value.subCommissionType() == null
                                ? original.subCommissionType()
                                : value.subCommissionType(),
                        value.parameters() == null ? original.parameters() : value.parameters());
        var validated =
                ProductCatalogValidation.newSpu(
                        new ProductSpu(
                                value.id(),
                                original.code(),
                                value.name(),
                                value.categoryId(),
                                value.brandId(),
                                value.description(),
                                value.image(),
                                original.status(),
                                value.skus(),
                                value.deliveryTypes(),
                                value.deliveryTemplateId(),
                                value.keyword(),
                                value.introduction(),
                                value.sliderPicUrls(),
                                value.sort(),
                                value.virtualSalesCount(),
                                value.specType(),
                                value.giveIntegral(),
                                value.subCommissionType(),
                                value.parameters()));
        // 先释放原组合键和默认项，允许同一事务内交换规格及默认选中项。
        existing.stream().map(ProductSku::id).sorted().forEach(productSkuGateway::lockById);
        productSkuGateway.clearVariantKeys(value.id());
        var retained = new HashSet<Long>();
        for (var sku : validated.skus()) {
            if (sku.id() == null) {
                var saved =
                        productSkuGateway.insertSku(
                                new ProductSku(
                                        null,
                                        value.id(),
                                        sku.code(),
                                        sku.name(),
                                        sku.price(),
                                        sku.stock(),
                                        sku.image(),
                                        sku.specs(),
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
                                        sku.defaultSelected()));
            } else {
                var old =
                        existing.stream()
                                .filter(item -> item.id().equals(sku.id()))
                                .findFirst()
                                .orElseThrow(() -> new IllegalArgumentException("SKU 不属于当前商品"));
                if (!retained.add(sku.id()) || !old.code().equals(sku.code())) {
                    throw new IllegalArgumentException("SKU 编号重复或编码已被修改");
                }
                productSkuGateway.lockById(sku.id());
                if (!productSkuGateway.updateSku(
                        new ProductSku(
                                sku.id(),
                                value.id(),
                                sku.code(),
                                sku.name(),
                                sku.price(),
                                sku.stock(),
                                sku.image(),
                                sku.specs(),
                                "ON_SHELF",
                                sku.weight(),
                                sku.volume(),
                                sku.marketPrice() == null ? old.marketPrice() : sku.marketPrice(),
                                sku.costPrice() == null ? old.costPrice() : sku.costPrice(),
                                sku.barCode() == null ? old.barCode() : sku.barCode(),
                                null,
                                sku.firstBrokeragePrice() == null
                                        ? old.firstBrokeragePrice()
                                        : sku.firstBrokeragePrice(),
                                sku.secondBrokeragePrice() == null
                                        ? old.secondBrokeragePrice()
                                        : sku.secondBrokeragePrice(),
                                sku.visible(),
                                sku.defaultSelected()))) {
                    throw new IllegalStateException("SKU 保存失败");
                }
            }
        }
        for (var old : existing) {
            if (!retained.contains(old.id())) {
                productSkuGateway.lockById(old.id());
                if (stockReservationGateway.hasActive(old.id())) {
                    throw new IllegalStateException("SKU仍有库存预占，不能移除");
                }
                if (!productSkuGateway.deleteSku(old.id())) {
                    throw new IllegalStateException("SKU 移除失败");
                }
            }
        }
        if (!productSpuGateway.updateSpu(value, expectedVersion)) {
            throw new ServiceException("商品已被修改，请重新读取后编辑", 409);
        }
        return true;
    }

    /** 组合商品主体、SKU 和属性。 */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public ProductSpu spu(Long id) {
        var value = productSpuGateway.findSpu(id);
        if (value == null || "DELETED".equals(value.status())) {
            return null;
        }
        return withSkus(value, productSkuGateway.catalogSkus(id));
    }

    /**
     * 组合 SKU 主体和属性。
     */
    @Transactional(readOnly = true)
    public ProductSku sku(Long id) {
        return productSkuGateway.catalogSku(id);
    }

    /**
     * 小程序只展示当前可见、价格有效的商品与 SKU。
     */
    @Transactional(readOnly = true)
    public ProductSpu product(Long id) {
        if (!productSpuGateway.visible(id)) {
            return null;
        }
        var value = spu(id);
        return value == null
                ? null
                : withSkus(
                        value,
                        value.skus().stream()
                                .filter(
                                        sku ->
                                                "ON_SHELF".equals(sku.status())
                                                        && Boolean.TRUE.equals(sku.visible())
                                                        && sku.price() != null
                                                        && sku.price().signum() >= 0)
                                .toList());
    }

    private ProductSpu withSkus(ProductSpu value, List<ProductSku> skus) {
        return new ProductSpu(
                value.id(),
                value.code(),
                value.name(),
                value.categoryId(),
                value.brandId(),
                value.description(),
                value.image(),
                value.status(),
                skus,
                value.deliveryTypes(),
                value.deliveryTemplateId(),
                value.keyword(),
                value.introduction(),
                value.sliderPicUrls(),
                value.sort(),
                value.virtualSalesCount(),
                value.specType(),
                value.giveIntegral(),
                value.subCommissionType(),
                value.salesCount(),
                value.createTime(),
                value.editVersion(),
                value.parameters());
    }

    private ProductSku withProperties(ProductSku value, List<ProductSkuSpec> specs) {
        return new ProductSku(
                value.id(),
                value.spuId(),
                value.code(),
                value.name(),
                value.price(),
                value.stock(),
                value.image(),
                specs == null
                        ? null
                        : specs.stream()
                                .map(
                                        property ->
                                                new ProductSkuSpec(
                                                        property.specId(),
                                                        property.specName(),
                                                        property.specValueId(),
                                                        property.specValueName()))
                                .toList(),
                value.status(),
                value.weight(),
                value.volume(),
                value.marketPrice(),
                value.costPrice(),
                value.barCode(),
                value.salesCount(),
                value.firstBrokeragePrice(),
                value.secondBrokeragePrice(),
                value.visible(),
                value.defaultSelected());
    }

    /**
     * 按编号锁字典，直接生成含编号及名称的规格列表。
     */
    private ProductSpu resolveProperties(ProductSpu value) {
        if (value == null
                || value.skus().isEmpty()
                || value.skus().size() > 100
                || value.skus().stream().anyMatch(Objects::isNull)) {
            throw new ServiceException("商品SKU不合法", 400);
        }
        var all = value.skus().stream().flatMap(sku -> sku.specs().stream()).toList();
        if (value.skus().stream().anyMatch(sku -> sku.specs().size() > 10)
                || all.stream()
                        .anyMatch(
                                property ->
                                        (property.specId() == null)
                                                        != (property.specValueId() == null)
                                                || (property.specId() != null
                                                        && (property.specId() <= 0
                                                                || property.specValueId() <= 0)))) {
            throw new ServiceException("商品规格编号不合法", 400);
        }
        boolean linked = all.stream().anyMatch(property -> property.specId() != null);
        if (!linked) {
            return value; // 存量名值资料只用于内部读取/兼容入口，HTTP请求必须提供编号。
        }
        if (all.stream().anyMatch(property -> property.specId() == null)) {
            throw new ServiceException("同一商品SKU必须选取相同规格项", 400);
        }
        var expected =
                value.skus().get(0).specs().stream()
                        .map(ProductSkuSpec::specId)
                        .collect(Collectors.toSet());
        for (var sku : value.skus()) {
            var selected =
                    sku.specs().stream().map(ProductSkuSpec::specId).collect(Collectors.toSet());
            if (selected.size() != sku.specs().size() || !selected.equals(expected)) {
                throw new ServiceException("SKU规格重复或规格项集合不一致", 400);
            }
        }
        var specs = new HashMap<Long, ProductSpec>();
        new TreeSet<>(all.stream().map(ProductSkuSpec::specId).toList())
                .forEach(
                        id -> {
                            var spec = productSpecGateway.lock(id);
                            if (spec == null) {
                                throw new ServiceException("商品规格不存在", 400);
                            }
                            specs.put(id, spec);
                        });
        var options = new HashMap<Long, ProductSpecValue>();
        new TreeSet<>(all.stream().map(ProductSkuSpec::specValueId).toList())
                .forEach(
                        id -> {
                            var option = productSpecValueGateway.lock(id);
                            if (option == null) {
                                throw new ServiceException("商品规格值不存在", 400);
                            }
                            options.put(id, option);
                        });
        var skus =
                value.skus().stream()
                        .map(
                                sku ->
                                        withProperties(
                                                sku,
                                                sku.specs().stream()
                                                        .map(
                                                                property -> {
                                                                    var spec =
                                                                            specs.get(
                                                                                    property
                                                                                            .specId());
                                                                    var option =
                                                                            options.get(
                                                                                    property
                                                                                            .specValueId());
                                                                    if (!spec.id()
                                                                            .equals(
                                                                                    option
                                                                                            .specId())) {
                                                                        throw new ServiceException(
                                                                                "规格值不属于所选规格项", 400);
                                                                    }
                                                                    if ((property.specName() != null
                                                                                    && !spec.name()
                                                                                            .equals(
                                                                                                    property
                                                                                                            .specName()))
                                                                            || (property
                                                                                                    .specValueName()
                                                                                            != null
                                                                                    && !option.name()
                                                                                            .equals(
                                                                                                    property
                                                                                                            .specValueName()))) {
                                                                        throw new ServiceException(
                                                                                "规格名称和值必须与字典一致",
                                                                                400);
                                                                    }
                                                                    return new ProductSkuSpec(
                                                                            spec.id(),
                                                                            spec.name(),
                                                                            option.id(),
                                                                            option.name());
                                                                })
                                                        .toList()))
                        .toList();
        return withSkus(value, skus);
    }
}
