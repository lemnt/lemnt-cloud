package com.lemnt.product.domain.product.model;

import com.lemnt.common.core.exception.ServiceException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;

/**
 * Pure rules shared by HTTP, RPC and future import use cases.
 */
public final class ProductCatalogValidation {
    private ProductCatalogValidation() {}

    /**
     * 文本。
     */
    public static String text(String value, int maximum, String label) {
        if (value == null || value.isBlank() || value.trim().length() > maximum) {
            throw new IllegalArgumentException(label + "不合法");
        }
        return value.trim();
    }

    /**
     * 可选。
     */
    public static String optional(String value, int maximum) {
        if (value != null && value.length() > maximum) {
            throw new IllegalArgumentException("字段过长");
        }
        return value;
    }

    /**
     * 编号。
     */
    public static void id(Long id) {
        if (id == null || id <= 0) {
            throw new IllegalArgumentException("编号不合法");
        }
    }

    /**
     * 状态。
     */
    public static String status(String status) {
        if (!Set.of("ENABLED", "DISABLED").contains(status == null ? "" : status)) {
            throw new IllegalArgumentException("状态只能为 ENABLED 或 DISABLED");
        }
        return status;
    }

    /**
     * 价格。
     */
    public static BigDecimal price(BigDecimal amount) {
        if (amount == null || amount.signum() < 0 || amount.precision() - amount.scale() > 17) {
            throw new IllegalArgumentException("价格不能小于0或超过DECIMAL(19,2)范围");
        }
        try {
            return amount.setScale(2, RoundingMode.UNNECESSARY);
        } catch (ArithmeticException ex) {
            throw new IllegalArgumentException("价格最多两位小数", ex);
        }
    }

    /**
     * 配置属性。
     */
    public static Map<String, String> specs(Map<String, String> specs) {
        if (specs == null) {
            return Map.of();
        }
        if (specs.size() > 10) {
            throw new IllegalArgumentException("最多10项规格");
        }
        var result = new TreeMap<String, String>();
        specs.forEach(
                (key, value) -> {
                    String normalized = text(key, 64, "规格名称");
                    if (result.put(normalized, text(value, 100, "规格值")) != null) {
                        throw new IllegalArgumentException("规格名称重复");
                    }
                });
        return Collections.unmodifiableMap(result);
    }

    /**
     * 规格组合键。
     */
    public static String variantKey(Map<String, String> specs) {
        StringBuilder canonical = new StringBuilder();
        new TreeMap<>(specs(specs))
                .forEach(
                        (key, value) ->
                                canonical
                                        .append(key.length())
                                        .append(':')
                                        .append(key)
                                        .append(value.length())
                                        .append(':')
                                        .append(value));
        try {
            return HexFormat.of()
                    .formatHex(
                            MessageDigest.getInstance("SHA-256")
                                    .digest(canonical.toString().getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    /**
     * 新商品SPU。
     */
    public static ProductSpu newSpu(ProductSpu input) {
        if (input == null || input.skus().isEmpty() || input.skus().size() > 100) {
            throw new IllegalArgumentException("商品必须包含1至100个SKU");
        }
        if (input.deliveryTypes().stream()
                        .anyMatch(type -> type == null || (type != 1 && type != 2))
                || input.deliveryTypes().stream().distinct().count() != input.deliveryTypes().size()
                || (input.deliveryTypes().contains(1)
                        && (input.deliveryTemplateId() == null
                                || input.deliveryTemplateId() <= 0))) {
            throw new ServiceException("商品配送方式或运费模板不合法", 400);
        }
        id(input.categoryId());
        id(input.brandId());
        String productName = text(input.name(), 200, "商品名称");
        Set<String> codes = new HashSet<>();
        Set<String> variants = new HashSet<>();
        Set<String> names = null;
        List<ProductSku> skus = new ArrayList<>();
        for (ProductSku sku : input.skus()) {
            if (sku == null || sku.stock() == null || sku.stock() < 0) {
                throw new IllegalArgumentException("SKU库存不合法");
            }
            if ((sku.weight() != null
                            && (sku.weight().signum() < 0
                                    || sku.weight().scale() > 6
                                    || sku.weight().precision() - sku.weight().scale() > 12))
                    || (sku.volume() != null
                            && (sku.volume().signum() < 0
                                    || sku.volume().scale() > 6
                                    || sku.volume().precision() - sku.volume().scale() > 12))) {
                throw new ServiceException("商品重量或体积不合法", 400);
            }
            String code = text(sku.code(), 64, "SKU编码");
            List<ProductSkuSpec> props = validatedProperties(sku.specs());
            if (!codes.add(code) || !variants.add(variantKey(props))) {
                throw new IllegalArgumentException("SKU编码或规格组合重复");
            }
            if (names != null
                    && !names.equals(
                            props.stream()
                                    .map(ProductSkuSpec::specName)
                                    .collect(Collectors.toSet()))) {
                throw new IllegalArgumentException("同一商品的SKU必须使用相同的规格名称");
            }
            names = props.stream().map(ProductSkuSpec::specName).collect(Collectors.toSet());
            skus.add(
                    new ProductSku(
                            sku.id(),
                            sku.spuId(),
                            code,
                            skuName(sku.name(), productName, props),
                            price(sku.price()),
                            sku.stock(),
                            optional(
                                    sku.image() == null || sku.image().isBlank()
                                            ? input.image()
                                            : sku.image(),
                                    500),
                            props == null
                                    ? null
                                    : props.stream()
                                            .map(
                                                    property ->
                                                            new ProductSkuSpec(
                                                                    property.specId(),
                                                                    property.specName(),
                                                                    property.specValueId(),
                                                                    property.specValueName()))
                                            .toList(),
                            "ON_SHELF",
                            sku.weight(),
                            sku.volume(),
                            sku.marketPrice() == null ? null : price(sku.marketPrice()),
                            sku.costPrice() == null ? null : price(sku.costPrice()),
                            optional(sku.barCode(), 64),
                            null,
                            sku.firstBrokeragePrice() == null
                                    ? null
                                    : price(sku.firstBrokeragePrice()),
                            sku.secondBrokeragePrice() == null
                                    ? null
                                    : price(sku.secondBrokeragePrice()),
                            !Boolean.FALSE.equals(sku.visible()),
                            Boolean.TRUE.equals(sku.defaultSelected())));
        }
        // 默认规格可以留空，但只能指向一个可见的 SKU。
        if (skus.stream().allMatch(sku -> Boolean.FALSE.equals(sku.visible()))) {
            throw new IllegalArgumentException("至少保留一个显示的规格");
        }
        if (skus.stream().anyMatch(sku -> Boolean.FALSE.equals(sku.visible())
                && Boolean.TRUE.equals(sku.defaultSelected()))) {
            throw new IllegalArgumentException("隐藏的规格不能设为默认");
        }
        if (skus.stream().filter(sku -> Boolean.TRUE.equals(sku.defaultSelected())).count() > 1) {
            throw new IllegalArgumentException("只能选中一个默认规格");
        }
        // 单规格沿用本系统无规格值的SKU，不创建特殊字典记录。
        if (Boolean.FALSE.equals(input.specType())
                && (skus.size() != 1 || !skus.get(0).specs().isEmpty())) {
            throw new IllegalArgumentException("单规格商品须包含一个无规格值的SKU");
        }
        if (Boolean.TRUE.equals(input.specType()) && (names == null || names.isEmpty())) {
            throw new IllegalArgumentException("多规格商品必须选择规格值");
        }
        if (input.giveIntegral() != null && input.giveIntegral() < 0) {
            throw new IllegalArgumentException("商品赠积分不能为负");
        }
        if (input.virtualSalesCount() != null && input.virtualSalesCount() < 0) {
            throw new IllegalArgumentException("虚拟销量不能小于0");
        }
        if (input.sort() != null && input.sort() < 0) {
            throw new IllegalArgumentException("商品排序不能为负");
        }
        if (input.sliderPicUrls() != null
                && (input.sliderPicUrls().size() > 5
                        || input.sliderPicUrls().stream()
                                .anyMatch(
                                        url ->
                                                url == null
                                                        || url.isBlank()
                                                        || url.length() > 500))) {
            throw new IllegalArgumentException("轮播图最多5张且地址不能为空或超过500字");
        }
        return new ProductSpu(
                null,
                text(input.code(), 64, "SPU编码"),
                productName,
                input.categoryId(),
                input.brandId(),
                optional(input.description(), 65535),
                optional(input.image(), 500),
                "OFF_SHELF",
                skus,
                input.deliveryTypes(),
                input.deliveryTemplateId(),
                optional(input.keyword(), 255),
                optional(input.introduction(), 128),
                input.sliderPicUrls(),
                input.sort(),
                input.virtualSalesCount(),
                input.specType(),
                input.giveIntegral(),
                input.subCommissionType(),
                input.parameters());
    }

    /**
     * 校验批量商品标识，拒绝重复编号和超量请求。
     */
    public static List<Long> ids(List<Long> ids, int maximum) {
        if (ids == null
                || ids.isEmpty()
                || ids.size() > maximum
                || ids.stream().anyMatch(id -> id == null || id <= 0)
                || new HashSet<>(ids).size() != ids.size()) {
            throw new IllegalArgumentException("商品编号集合不合法");
        }
        return ids.stream().sorted().toList();
    }

    /**
     * 列表保留编号关联，校验名称和值及重复规格项。
     */
    public static List<ProductSkuSpec> validatedProperties(List<ProductSkuSpec> values) {
        if (values == null || values.size() > 10) {
            throw new IllegalArgumentException("SKU规格不合法");
        }
        var names = new HashSet<String>();
        var ids = new HashSet<Long>();
        return values.stream()
                .map(
                        value -> {
                            String name = text(value.specName(), 64, "规格名称");
                            String option = text(value.specValueName(), 100, "规格值");
                            if (!names.add(name)
                                    || ((value.specId() == null) != (value.specValueId() == null))
                                    || (value.specId() != null
                                            && (value.specId() <= 0
                                                    || value.specValueId() <= 0
                                                    || !ids.add(value.specId())))) {
                                throw new IllegalArgumentException("SKU规格重复或编号不合法");
                            }
                            return new ProductSkuSpec(
                                    value.specId(), name, value.specValueId(), option);
                        })
                .toList();
    }

    /**
     * 延续存量变体键，避免仅调整合同就改变已有唯一键。
     */
    public static String variantKey(List<ProductSkuSpec> values) {
        return variantKey(ProductSkuSpec.names(validatedProperties(values)));
    }

    /** 使用字典解析后的规格值生成名称，超长时保留商品名。 */
    private static String skuName(String name, String productName, List<ProductSkuSpec> props) {
        if (name != null && !name.isBlank()) {
            return text(name, 200, "SKU名称");
        }
        String suffix =
                props.stream().map(ProductSkuSpec::specValueName).collect(Collectors.joining(" / "));
        String generated = (productName + " " + suffix).trim();
        return generated.length() <= 200 ? generated : productName;
    }
}
