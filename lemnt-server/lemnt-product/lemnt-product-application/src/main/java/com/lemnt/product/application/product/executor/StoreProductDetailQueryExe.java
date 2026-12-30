package com.lemnt.product.application.product.executor;

import com.lemnt.product.application.product.cmd.ProductBrowseHistoryCreateCmd;
import com.lemnt.product.application.product.dto.ProductParameterDTO;
import com.lemnt.product.application.product.dto.StoreDetailDTO;
import com.lemnt.product.application.product.dto.StoreSkuDTO;
import com.lemnt.product.application.product.service.ProductBrowseHistoryService;
import com.lemnt.product.application.product.service.ProductCatalogService;
import com.lemnt.product.domain.product.gateway.ProductSpuGateway;
import com.lemnt.product.domain.product.model.ProductCatalogValidation;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * 门店目录查询执行器。
 */
@Component
@RequiredArgsConstructor
public class StoreProductDetailQueryExe {
    private final ProductCatalogService catalogService;
    private final ProductSpuGateway productSpuGateway;
    private final ProductBrowseHistoryService browseHistory;

    private String money(BigDecimal v) {
        return v.setScale(2, RoundingMode.UNNECESSARY).toPlainString();
    }

    /**
     * 执行门店目录查询。
     */
    public StoreDetailDTO execute(Long id, Long memberId) {
        ProductCatalogValidation.id(id);
        var v = catalogService.product(id);
        if (v == null || !productSpuGateway.recordBrowse(id)) {
            return null;
        }
        // 公开浏览都累计次数，足迹只归属网关认证的当前会员。
        if (memberId != null) {
            browseHistory.create(new ProductBrowseHistoryCreateCmd(memberId, id));
        }
        int sales = productSpuGateway.salesCount(v.id());
        return new StoreDetailDTO(
                v.id(),
                v.name(),
                v.categoryId(),
                v.brandId(),
                v.description(),
                v.image(),
                v.skus().stream()
                        .map(
                                s ->
                                        new StoreSkuDTO(
                                                s.id(),
                                                s.name(),
                                                money(s.price()),
                                                s.stock(),
                                                s.image(),
                                                s.specs() == null
                                                        ? null
                                                        : s.specs().stream()
                                                                .map(
                                                                        property ->
                                                                                new StoreSkuDTO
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
                                                s.marketPrice() == null
                                                        ? null
                                                        : money(s.marketPrice()),
                                                Boolean.TRUE.equals(s.defaultSelected())))
                        .toList(),
                sales,
                v.introduction(),
                v.sliderPicUrls(),
                v.deliveryTypes(),
                v.deliveryTemplateId(),
                v.virtualSalesCount() == null ? null : (long) sales + v.virtualSalesCount(),
                productSpuGateway.purchaseEnabled(id),
                ProductParameterDTO.from(v.parameters()));
    }
}
