package com.lemnt.product.application.product.service;

import com.lemnt.product.domain.product.gateway.ProductBrandGateway;
import com.lemnt.product.domain.product.gateway.ProductCategoryGateway;
import com.lemnt.product.domain.product.model.ProductCatalogValidation;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 目录校验服务。
 */
@Component
@RequiredArgsConstructor
public class ProductValidationService {
    private final ProductBrandGateway brandGateway;
    private final ProductCategoryGateway categoryGateway;

    /** 未选品牌时使用预置品牌，保留商品与品牌之间的外键约束。 */
    public Long resolveBrandId(Long brandId) {
        if (brandId != null) {
            return brandId;
        }
        return brandGateway.brands().stream()
                .filter(brand -> "无品牌".equals(brand.name()) && "ENABLED".equals(brand.status()))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("请选择品牌或启用默认品牌「无品牌」"))
                .id();
    }

    /**
     * 已启用引用。
     */
    public void enabledReferences(Long categoryId, Long brandId) {
        ProductCatalogValidation.id(categoryId);
        ProductCatalogValidation.id(brandId);
        var category = categoryGateway.category(categoryId);
        var brand = brandGateway.brand(brandId);
        if (category == null
                || !"ENABLED".equals(category.status())
                || brand == null
                || !"ENABLED".equals(brand.status())) {
            throw new IllegalArgumentException("分类或品牌不存在或已停用");
        }
        if (category.parentId() != null) {
            var parent = categoryGateway.category(category.parentId());
            if (parent == null || !"ENABLED".equals(parent.status())) {
                throw new IllegalArgumentException("父分类已停用");
            }
        }
    }
}
