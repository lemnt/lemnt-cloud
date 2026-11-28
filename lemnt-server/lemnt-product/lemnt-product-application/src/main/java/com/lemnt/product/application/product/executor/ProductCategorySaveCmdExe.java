package com.lemnt.product.application.product.executor;

import com.lemnt.product.application.product.cmd.ProductCategorySaveCmd;
import com.lemnt.product.application.product.converter.ProductCatalogDTOConverter;
import com.lemnt.product.application.product.dto.ProductCategoryDTO;
import com.lemnt.product.domain.product.gateway.ProductCategoryGateway;
import com.lemnt.product.domain.product.model.ProductCatalogValidation;
import com.lemnt.product.domain.product.model.ProductCategory;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.util.Objects;

/**
 * 分类保存命令执行器。
 */
@Component
@RequiredArgsConstructor
public class ProductCategorySaveCmdExe {
    private final ProductCategoryGateway categoryGateway;

    /**
     * 执行分类保存命令。
     */
    @Transactional(rollbackFor = Exception.class)
    public ProductCategoryDTO execute(ProductCategorySaveCmd cmd) {
        if (cmd == null) {
            throw new IllegalArgumentException("分类参数不能为空");
        }
        if (cmd.id() != null) {
            ProductCatalogValidation.id(cmd.id());
            var old = categoryGateway.category(cmd.id());
            if (old == null) {
                throw new IllegalArgumentException("分类不存在");
            }
            if (!Objects.equals(old.parentId(), cmd.parentId())) {
                throw new IllegalArgumentException("分类父级不允许修改");
            }
        }
        if (cmd.parentId() != null) {
            ProductCatalogValidation.id(cmd.parentId());
            var parent = categoryGateway.category(cmd.parentId());
            if (parent == null || parent.parentId() != null || cmd.parentId().equals(cmd.id())) {
                throw new IllegalArgumentException("分类只允许两级且父分类必须存在");
            }
        }
        if (cmd.sort() == null || cmd.sort() < 0) {
            throw new IllegalArgumentException("排序不能小于0");
        }
        var category =
                new ProductCategory(
                        cmd.id(),
                        cmd.parentId(),
                        ProductCatalogValidation.text(cmd.name(), 100, "分类名称"),
                        ProductCatalogValidation.optional(cmd.picUrl(), 500),
                        cmd.sort(),
                        ProductCatalogValidation.status(cmd.status()));
        return ProductCatalogDTOConverter.category(categoryGateway.saveCategory(category));
    }
}
