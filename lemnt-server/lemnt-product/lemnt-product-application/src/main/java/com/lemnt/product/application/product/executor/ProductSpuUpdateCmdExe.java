package com.lemnt.product.application.product.executor;

import com.lemnt.product.application.product.cmd.ProductSpuUpdateCmd;
import com.lemnt.product.application.product.service.ProductCatalogService;
import com.lemnt.product.application.product.service.ProductValidationService;
import com.lemnt.product.domain.product.model.ProductCatalogValidation;
import com.lemnt.product.domain.product.model.ProductSpu;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/**
 * 商品SPU更新命令执行器。
 */
@Component
@RequiredArgsConstructor
public class ProductSpuUpdateCmdExe {
    private final ProductCatalogService productCatalogService;
    private final ProductValidationService catalogValidationService;

    /** 执行商品SPU更新命令。 */
    @Transactional(rollbackFor = Exception.class, isolation = Isolation.READ_COMMITTED)
    public boolean execute(ProductSpuUpdateCmd cmd) {
        if (cmd == null) {
            throw new IllegalArgumentException("商品参数不能为空");
        }
        ProductCatalogValidation.id(cmd.id());
        Long brandId = catalogValidationService.resolveBrandId(cmd.brandId());
        catalogValidationService.enabledReferences(cmd.categoryId(), brandId);
        return productCatalogService.updateSpu(
                new ProductSpu(
                        cmd.id(),
                        null,
                        ProductCatalogValidation.text(cmd.name(), 200, "商品名称"),
                        cmd.categoryId(),
                        brandId,
                        ProductCatalogValidation.optional(cmd.description(), 65535),
                        ProductCatalogValidation.optional(cmd.image(), 500),
                        null,
                        cmd.skus(),
                        cmd.deliveryTypes(),
                        cmd.deliveryTemplateId(),
                        cmd.keyword(),
                        cmd.introduction(),
                        cmd.sliderPicUrls(),
                        cmd.sort(),
                        cmd.virtualSalesCount(),
                        cmd.specType(),
                        cmd.giveIntegral(),
                        cmd.subCommissionType(),
                        cmd.parameters()),
                cmd.editVersion(),
                cmd.removedSkuIds());
    }
}
