package com.lemnt.order.adapter.admin.statistics.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;

/**
 * 商品销售排行响应行。
 */
@Schema(description = "商品销售排行行")
public record ProductSalesRankRes(
        @Schema(description = "SPU编号") Long spuId,
        @Schema(description = "下单时SPU名称快照") String spuName,
        @Schema(description = "已售件数") long saleQuantity,
        @Schema(description = "已售实付金额，元") String saleAmount,
        @Schema(description = "涉及订单数") long orderCount)
        implements Serializable {}
