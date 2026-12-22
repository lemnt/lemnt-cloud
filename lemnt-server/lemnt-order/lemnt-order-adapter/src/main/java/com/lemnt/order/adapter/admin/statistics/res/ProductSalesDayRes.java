package com.lemnt.order.adapter.admin.statistics.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;

/**
 * 商品销售按日响应行。
 */
@Schema(description = "商品销售按日行")
public record ProductSalesDayRes(
        @Schema(description = "自然日，YYYY-MM-DD") String day,
        @Schema(description = "当日涉及订单数") long orderCount,
        @Schema(description = "当日已售件数") long saleQuantity,
        @Schema(description = "当日已售实付金额，元") String saleAmount,
        @Schema(description = "当日订单行已退货件数合计") long refundQuantity)
        implements Serializable {}
