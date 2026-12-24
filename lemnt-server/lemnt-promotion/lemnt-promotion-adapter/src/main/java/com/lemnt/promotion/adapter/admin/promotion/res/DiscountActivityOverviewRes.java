package com.lemnt.promotion.adapter.admin.promotion.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;
import java.math.BigDecimal;

/** 列表所需的折扣示例和数量，关联商品及 SKU 编号仍需详情权限。 */
@Schema(description = "折扣列表规则概览")
public record DiscountActivityOverviewRes(
        @Schema(description = "实际SKU规则数") int ruleCount,
        @Schema(description = "按SPU去重的商品数") long productCount,
        @Schema(description = "示例优惠类型，PRICE减价或PERCENT折扣") String firstDiscountType,
        @Schema(description = "示例优惠百分比，基点") Integer firstDiscountPercent,
        @Schema(description = "示例减价金额，元") BigDecimal firstDiscountPrice)
        implements Serializable {}
