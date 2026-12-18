package com.lemnt.product.application.product.executor;

import com.lemnt.product.domain.product.gateway.ProductCategoryGateway;
import com.lemnt.product.domain.product.model.ProductCatalogValidation;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 分类删除命令执行器。
 */
@Component
@RequiredArgsConstructor
public class ProductCategoryDeleteCmdExe {
    private final ProductCategoryGateway categoryGateway;

    /**
     * 执行分类删除命令。
     */
    public boolean execute(Long id) {
        ProductCatalogValidation.id(id);
        return categoryGateway.deleteCategory(id);
    }
}
