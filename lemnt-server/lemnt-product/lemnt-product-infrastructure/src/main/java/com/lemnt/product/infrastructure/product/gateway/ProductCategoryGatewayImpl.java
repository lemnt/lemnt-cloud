package com.lemnt.product.infrastructure.product.gateway;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.lemnt.product.domain.product.gateway.ProductCategoryGateway;
import com.lemnt.product.domain.product.model.ProductCategory;
import com.lemnt.product.infrastructure.product.converter.ProductCatalogConverter;
import com.lemnt.product.infrastructure.product.dataobject.ProductCategoryDO;
import com.lemnt.product.infrastructure.product.mapper.ProductCategoryMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * ProductCategory 表持久化实现。
 */
@Component
@RequiredArgsConstructor
public class ProductCategoryGatewayImpl implements ProductCategoryGateway {
    private final ProductCategoryMapper categoryMapper;

    @Override
    public List<ProductCategory> categories() {
        var rows =
                categoryMapper.selectList(
                        Wrappers.<ProductCategoryDO>lambdaQuery()
                                .orderByAsc(ProductCategoryDO::getSort)
                                .orderByAsc(ProductCategoryDO::getId)
                                .last("LIMIT 1001"));
        if (rows.size() > 1000) {
            throw new IllegalStateException("分类超过1000条，请先接入分页分类维护");
        }
        return rows.stream().map(ProductCatalogConverter::category).toList();
    }

    @Override
    public ProductCategory category(Long id) {
        return ProductCatalogConverter.category(categoryMapper.selectById(id));
    }

    @Override
    public ProductCategory lockCategory(Long id) {
        return ProductCatalogConverter.category(categoryMapper.lockCategory(id));
    }

    @Override
    public ProductCategory saveCategory(ProductCategory value) {
        var row = ProductCatalogConverter.category(value);
        if (value.id() == null) {
            categoryMapper.insert(row);
        } else if (categoryMapper.update(
                        null,
                        Wrappers.<ProductCategoryDO>lambdaUpdate()
                                .set(ProductCategoryDO::getName, row.getName())
                                .set(ProductCategoryDO::getPicUrl, row.getPicUrl())
                                .set(ProductCategoryDO::getSort, row.getSort())
                                .set(ProductCategoryDO::getStatus, row.getStatus())
                                .eq(ProductCategoryDO::getId, row.getId()))
                != 1) {
            throw new IllegalArgumentException("分类不存在");
        }
        return ProductCatalogConverter.category(row);
    }

    @Override
    public boolean deleteCategory(Long id) {
        try {
            return categoryMapper.deleteById(id) == 1;
        } catch (DataIntegrityViolationException ex) {
            throw new IllegalStateException("分类仍被子分类或商品引用", ex);
        }
    }

    @Override
    public List<ProductCategory> listEnableCategories() {
        return listEnableCategories(null);
    }

    @Override
    public List<ProductCategory> listEnableCategories(List<Long> ids) {
        if (ids != null && ids.isEmpty()) return List.of();
        var rows =
                categoryMapper.selectList(
                        Wrappers.<ProductCategoryDO>lambdaQuery()
                                .eq(ProductCategoryDO::getStatus, "ENABLED")
                                .in(ids != null, ProductCategoryDO::getId, ids)
                                .orderByAsc(ProductCategoryDO::getSort)
                                .orderByAsc(ProductCategoryDO::getId));
        return rows.stream().map(ProductCatalogConverter::category).toList();
    }

    @Override
    public List<ProductCategory> enabledChildren(List<Long> parentIds) {
        if (parentIds.isEmpty()) return List.of();
        return categoryMapper
                .selectList(
                        Wrappers.<ProductCategoryDO>lambdaQuery()
                                .eq(ProductCategoryDO::getStatus, "ENABLED")
                                .in(ProductCategoryDO::getParentId, parentIds)
                                .orderByAsc(ProductCategoryDO::getSort)
                                .orderByAsc(ProductCategoryDO::getId))
                .stream()
                .map(ProductCatalogConverter::category)
                .toList();
    }
}
