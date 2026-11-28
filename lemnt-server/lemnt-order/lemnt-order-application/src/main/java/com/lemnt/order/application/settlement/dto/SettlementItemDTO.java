package com.lemnt.order.application.settlement.dto;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.List;

/**
 * 结算明细数据传输对象。
 */
public record SettlementItemDTO(
        Long productId,
        String productCode,
        String productName,
        BigDecimal unitPrice,
        Integer quantity,
        BigDecimal lineAmount,
        BigDecimal payAmount,
        BigDecimal deliveryPrice,
        Long spuId,
        String spuName,
        List<Spec> specs,
        String picUrl,
        Long orderItemId,
        Boolean commentStatus)
        implements Serializable {
    /**
     * 兼容报价/历史快照，订单项和评价元数据由持久化后读取。
     */
    public SettlementItemDTO(
            Long productId,
            String productCode,
            String productName,
            BigDecimal unitPrice,
            Integer quantity,
            BigDecimal lineAmount,
            BigDecimal payAmount,
            BigDecimal deliveryPrice,
            Long spuId,
            String spuName,
            List<Spec> specs,
            String picUrl) {
        this(
                productId,
                productCode,
                productName,
                unitPrice,
                quantity,
                lineAmount,
                payAmount,
                deliveryPrice,
                spuId,
                spuName,
                specs,
                picUrl,
                null,
                null);
    }

    public SettlementItemDTO {
        specs = specs == null ? null : List.copyOf(specs);
    }

    /**
     * 历史未保存商品元数据，保持为空，不查询现值补历史。
     */
    public SettlementItemDTO(
            Long productId,
            String productCode,
            String productName,
            BigDecimal unitPrice,
            Integer quantity,
            BigDecimal lineAmount,
            BigDecimal payAmount,
            BigDecimal deliveryPrice) {
        this(
                productId,
                productCode,
                productName,
                unitPrice,
                quantity,
                lineAmount,
                payAmount,
                deliveryPrice,
                null,
                null,
                null,
                null);
    }

    /**
     * 历史快照缺少配送字段，读取时保留未配置状态。
     */
    public SettlementItemDTO(
            Long productId,
            String productCode,
            String productName,
            BigDecimal unitPrice,
            Integer quantity,
            BigDecimal lineAmount) {
        this(
                productId,
                productCode,
                productName,
                unitPrice,
                quantity,
                lineAmount,
                null,
                BigDecimal.ZERO.setScale(2));
    }

    /**
     * 保存时的规格编号和名称，历史缺失编号保持为空。
     */
    public record Spec(Long specId, String specName, Long specValueId, String specValueName)
            implements Serializable {}
}
