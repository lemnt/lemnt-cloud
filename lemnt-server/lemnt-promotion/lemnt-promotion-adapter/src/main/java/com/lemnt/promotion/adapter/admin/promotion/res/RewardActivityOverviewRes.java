package com.lemnt.promotion.adapter.admin.promotion.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;
import java.math.BigDecimal;

/** 列表所需的满减首档和规则总数，不包含赠券模板编号或适用商品编号。 */
@Schema(description = "满减列表规则概览")
public record RewardActivityOverviewRes(
        @Schema(description = "总阶梯数") int ruleCount,
        @Schema(description = "首档门槛") BigDecimal firstLimit,
        @Schema(description = "首档减免金额，元") BigDecimal firstDiscountPrice,
        @Schema(description = "首档包邮") boolean firstFreeDelivery,
        @Schema(description = "首档赠积分") Integer firstPoint,
        @Schema(description = "首档是否配置赠券") boolean firstCouponGift)
        implements Serializable {}
