package com.lemnt.product.application.product.executor;

import com.lemnt.product.application.product.cmd.ProductSpuCategoryMoveCmd;
import com.lemnt.product.application.product.dto.ProductSpuCategoryMoveDTO;
import com.lemnt.product.domain.product.gateway.ProductCategoryGateway;
import com.lemnt.product.domain.product.gateway.ProductSpuGateway;
import com.lemnt.product.domain.product.model.ProductCatalogValidation;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

/** 只修改分类引用；不以整份商品及SKU快照覆盖已有资料。 */
@Component
@RequiredArgsConstructor
public class ProductSpuCategoryMoveCmdExe {
    private final ProductCategoryGateway categoryGateway;
    private final ProductSpuGateway spuGateway;

    @Transactional(rollbackFor = Exception.class)
    public ProductSpuCategoryMoveDTO execute(ProductSpuCategoryMoveCmd cmd) {
        ProductCatalogValidation.id(cmd.spuId());
        ProductCatalogValidation.id(cmd.expectedCategoryId());
        ProductCatalogValidation.id(cmd.targetCategoryId());
        var spu = spuGateway.lockSpu(cmd.spuId());
        if (spu == null || !("ON_SHELF".equals(spu.status()) || "OFF_SHELF".equals(spu.status()))) {
            return rejected(cmd, null, "商品不存在或已回收");
        }
        if (cmd.targetCategoryId().equals(spu.categoryId())) {
            return new ProductSpuCategoryMoveDTO(cmd.spuId(), true, spu.categoryId(), "商品已在目标分类");
        }
        if (!cmd.expectedCategoryId().equals(spu.categoryId())) {
            return rejected(cmd, spu.categoryId(), "原分类已变化，请刷新后重新预览");
        }
        var category = categoryGateway.lockCategory(cmd.targetCategoryId());
        if (category == null || !"ENABLED".equals(category.status())) {
            return rejected(cmd, spu.categoryId(), "目标分类不存在或已停用");
        }
        if (category.parentId() != null) {
            var parent = categoryGateway.lockCategory(category.parentId());
            if (parent == null || parent.parentId() != null || !"ENABLED".equals(parent.status())) {
                return rejected(cmd, spu.categoryId(), "目标分类的父分类不存在或已停用");
            }
        }
        if (!spuGateway.moveCategory(
                cmd.spuId(), cmd.expectedCategoryId(), cmd.targetCategoryId())) {
            throw new IllegalStateException("商品分类更新失败");
        }
        return new ProductSpuCategoryMoveDTO(cmd.spuId(), true, cmd.targetCategoryId(), "分类已更新");
    }

    private static ProductSpuCategoryMoveDTO rejected(
            ProductSpuCategoryMoveCmd cmd, Long actualCategoryId, String message) {
        return new ProductSpuCategoryMoveDTO(cmd.spuId(), false, actualCategoryId, message);
    }
}
