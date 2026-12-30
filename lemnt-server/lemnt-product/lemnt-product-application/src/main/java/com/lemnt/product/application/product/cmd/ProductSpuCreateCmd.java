package com.lemnt.product.application.product.cmd;

import com.lemnt.product.domain.product.model.ProductParameter;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.List;

/** 商品SPU创建命令。 */
public record ProductSpuCreateCmd(
        Long operatorId,
        String requestNo,
        String fingerprint,
        String legacyDefaultFingerprint,
        String code,
        String name,
        Long categoryId,
        Long brandId,
        String description,
        String image,
        List<ProductSkuDraft> skus,
        List<Integer> deliveryTypes,
        Long deliveryTemplateId,
        String keyword,
        String introduction,
        List<String> sliderPicUrls,
        Integer sort,
        Boolean specType,
        Integer giveIntegral,
        Boolean subCommissionType,
        List<ProductParameter> parameters)
        implements Serializable {
    /**
     * 商品商品SKU草稿。
     */
    public record ProductSkuDraft(
            String code,
            String name,
            BigDecimal price,
            Integer stock,
            String image,
            List<Spec> specs,
            BigDecimal weight,
            BigDecimal volume,
            BigDecimal marketPrice,
            BigDecimal costPrice,
            String barCode,
            BigDecimal firstBrokeragePrice,
            BigDecimal secondBrokeragePrice,
            Boolean visible,
            Boolean defaultSelected) {
        /** 旧调用没有商品补充资料，保留未知值。 */
        public ProductSkuDraft(
                String code,
                String name,
                BigDecimal price,
                Integer stock,
                String image,
                List<Spec> specs,
                BigDecimal weight,
                BigDecimal volume) {
            this(
                    code, name, price, stock, image, specs, weight, volume, null, null, null, null,
                    null, true, false);
        }

        /**
         * 未配置配送参数的草稿。
         */
        public ProductSkuDraft(
                String code,
                String name,
                BigDecimal price,
                Integer stock,
                String image,
                List<Spec> specs) {
            this(code, name, price, stock, image, specs, null, null);
        }

        public record Spec(Long specId, String specName, Long specValueId, String specValueName) {}
    }

}
