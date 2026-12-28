package com.lemnt.product.application.product.executor;

import com.lemnt.product.application.product.cmd.ProductSpuShelfCmd;
import com.lemnt.product.application.product.service.ProductCatalogService;
import com.lemnt.product.application.product.service.ProductValidationService;
import com.lemnt.product.domain.product.gateway.ProductSpuGateway;
import com.lemnt.product.domain.product.model.ProductCatalogValidation;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

/**
 * 商品商品SPU上架命令执行器。
 */
@Component
@RequiredArgsConstructor
public class ProductSpuShelfCmdExe {
    private final ProductCatalogService catalogService;
    private final ProductSpuGateway productSpuGateway;
    private final ProductValidationService catalogValidationService;

    /**
     * 执行商品商品SPU上架命令。
     */
    @Transactional(rollbackFor = Exception.class)
    public boolean execute(ProductSpuShelfCmd cmd) {
        if (cmd == null) {
            throw new IllegalArgumentException("上架参数不能为空");
        }
        ProductCatalogValidation.id(cmd.id());
        var value = catalogService.spu(cmd.id());
        if (value == null) {
            return false;
        }
        if (!Set.of("ON_SHELF", "OFF_SHELF").contains(value.status())) {
            throw new IllegalStateException("回收站商品须先恢复");
        }
        if (cmd.onShelf()) {
            catalogValidationService.enabledReferences(value.categoryId(), value.brandId());
            if (value.skus().stream().noneMatch(sku -> "ON_SHELF".equals(sku.status()) && Boolean.TRUE.equals(sku.visible()))) {
                throw new IllegalStateException("没有SKU不能上架");
            }
        }
        return productSpuGateway.shelf(cmd.id(), cmd.onShelf());
    }
}
