package com.lemnt.promotion.adapter.admin.promotion.req;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.NotNull;
import java.io.Serializable;
import java.math.BigDecimal;

/**
 * 积分商城活动商品请求。
 */
@Schema(description = "积分商城活动商品请求")
public record PointProductReq(
        @Schema(description = "SKU 编号") @NotNull Long skuId,
        @Schema(description = "单会员可兑换次数") @NotNull Integer exchangeCount,
        @Schema(description = "所需积分") @NotNull Integer point,
        @Schema(description = "补差金额，单位元") @NotNull BigDecimal price,
        @Schema(description = "库存") @NotNull Integer stock,
        @Schema(description = "编辑时加载的原可用库存；新增SKU留空") Integer expectedStock)
        implements Serializable {}
