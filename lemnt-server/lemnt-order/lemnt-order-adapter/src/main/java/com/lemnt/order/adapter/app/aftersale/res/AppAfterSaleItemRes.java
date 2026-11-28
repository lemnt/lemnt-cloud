package com.lemnt.order.adapter.app.aftersale.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.List;

/**
 * 会员可售后商品额度。
 */
@Schema(description = "会员可售后商品额度")
public record AppAfterSaleItemRes(
        @Schema(description = "订单行编号") Long orderItemId,
        @Schema(description = "商品编号") Long productId,
        @Schema(description = "商品名称") String productName,
        @Schema(description = "购买数量") Integer quantity,
        @Schema(description = "剩余可售后数量") Integer refundableQuantity,
        @Schema(description = "剩余可退金额，元") BigDecimal refundableAmount,
        @Schema(description = "SPU编号") Long spuId,
        @Schema(description = "SPU名称") String spuName,
        @Schema(description = "规格快照") List<Spec> specs,
        @Schema(description = "商品图片") String picUrl,
        @Schema(description = "已成功退款数量，历史未知为NULL") Integer refundedQuantity)
        implements Serializable {
    /**
     * 兼容旧响应构造。
     */
    public AppAfterSaleItemRes(
            Long orderItemId,
            Long productId,
            String productName,
            Integer quantity,
            Integer refundableQuantity,
            BigDecimal refundableAmount,
            Long spuId,
            String spuName,
            List<Spec> specs,
            String picUrl) {
        this(
                orderItemId,
                productId,
                productName,
                quantity,
                refundableQuantity,
                refundableAmount,
                spuId,
                spuName,
                specs,
                picUrl,
                null);
    }

    public AppAfterSaleItemRes {
        specs = specs == null ? null : List.copyOf(specs);
    }

    /**
     * 保存时的规格编号和名称。
     */
    @Schema(description = "规格快照")
    public record Spec(
            @Schema(description = "规格编号") Long specId,
            @Schema(description = "规格名称") String specName,
            @Schema(description = "规格值编号") Long specValueId,
            @Schema(description = "规格值名称") String specValueName)
            implements Serializable {}
}
