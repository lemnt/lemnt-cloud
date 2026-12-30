package com.lemnt.product.application.product.executor;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.product.application.product.cmd.ProductSpuCreateCmd;
import com.lemnt.product.application.product.converter.ProductCatalogDTOConverter;
import com.lemnt.product.application.product.dto.ProductSpuDTO;
import com.lemnt.product.application.product.service.ProductCatalogService;
import com.lemnt.product.application.product.service.ProductValidationService;
import com.lemnt.product.domain.product.gateway.ProductSpuCreateReceiptGateway;
import com.lemnt.product.domain.product.model.ProductSku;
import com.lemnt.product.domain.product.model.ProductSkuSpec;
import com.lemnt.product.domain.product.model.ProductSpu;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Objects;

/**
 * 商品SPU创建命令执行器。
 */
@Component
@RequiredArgsConstructor
public class ProductSpuCreateCmdExe {
    private final ProductCatalogService catalogService;
    private final ProductValidationService catalogValidationService;
    private final ProductSpuCreateReceiptGateway receipts;

    /**
     * 执行商品SPU创建命令。
     */
    @Transactional(rollbackFor = Exception.class)
    public ProductSpuDTO execute(ProductSpuCreateCmd cmd) {
        if (cmd == null
                || cmd.skus() == null
                || cmd.skus().size() > 100
                || cmd.skus().stream().anyMatch(Objects::isNull)) {
            throw new IllegalArgumentException("商品参数不合法");
        }
        if (cmd.operatorId() == null
                || cmd.operatorId() <= 0
                || cmd.requestNo() == null
                || !cmd.requestNo().matches("[A-Za-z0-9_-]{1,40}")
                || cmd.fingerprint() == null
                || !cmd.fingerprint().matches("[a-f0-9]{64}")) {
            throw new ServiceException("商品创建请求编号不合法", 400);
        }
        receipts.createIfAbsent(cmd.operatorId(), cmd.requestNo(), cmd.fingerprint());
        var receipt = receipts.lock(cmd.operatorId(), cmd.requestNo());
        // 已完成回执允许旧页面默认 0 与新页面省略值互重放。其他字段和非零旧值仍须原样匹配。
        boolean legacyDefaultReplay = receipt.result() != null
                && receipt.fingerprint().equals(cmd.legacyDefaultFingerprint());
        if (!cmd.fingerprint().equals(receipt.fingerprint()) && !legacyDefaultReplay) {
            throw new ServiceException("商品创建请求内容已变化，请核验原请求后再新建", 409);
        }
        if (receipt.result() != null) {
            return ProductCatalogDTOConverter.spu(receipt.result());
        }
        var drafts =
                cmd.skus().stream()
                        .map(
                                s ->
                                        new ProductSku(
                                                null,
                                                null,
                                                s.code(),
                                                s.name(),
                                                s.price(),
                                                s.stock(),
                                                s.image(),
                                                s.specs() == null
                                                        ? null
                                                        : s.specs().stream()
                                                                .map(
                                                                        property ->
                                                                                new ProductSkuSpec(
                                                                                        property
                                                                                                .specId(),
                                                                                        property
                                                                                                .specName(),
                                                                                        property
                                                                                                .specValueId(),
                                                                                        property
                                                                                                .specValueName()))
                                                                .toList(),
                                                null,
                                                s.weight(),
                                                s.volume(),
                                                s.marketPrice(),
                                                s.costPrice(),
                                                s.barCode(),
                                                null,
                                                s.firstBrokeragePrice(),
                                                s.secondBrokeragePrice(),
                                                s.visible(),
                                                s.defaultSelected()))
                        .toList();
        var value =
                new ProductSpu(
                        null,
                        cmd.code(),
                        cmd.name(),
                        cmd.categoryId(),
                        catalogValidationService.resolveBrandId(cmd.brandId()),
                        cmd.description(),
                        cmd.image(),
                        null,
                        drafts,
                        cmd.deliveryTypes(),
                        cmd.deliveryTemplateId(),
                        cmd.keyword(),
                        cmd.introduction(),
                        cmd.sliderPicUrls(),
                        cmd.sort(),
                        null, // 不再录入虚拟销量；旧创建请求的原始字段仅参与幂等识别。
                        cmd.specType(),
                        cmd.giveIntegral() == null ? 0 : cmd.giveIntegral(),
                        Boolean.TRUE.equals(cmd.subCommissionType()),
                        cmd.parameters());
        catalogValidationService.enabledReferences(value.categoryId(), value.brandId());
        var saved = catalogService.createSpu(value);
        if (saved == null) throw new IllegalStateException("商品创建回执缺失");
        receipts.complete(cmd.operatorId(), cmd.requestNo(), saved);
        return ProductCatalogDTOConverter.spu(saved);
    }
}
