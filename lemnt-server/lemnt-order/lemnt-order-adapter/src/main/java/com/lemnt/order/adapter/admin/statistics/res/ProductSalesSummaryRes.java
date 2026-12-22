package com.lemnt.order.adapter.admin.statistics.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;

/**
 * 商品销售概览响应。
 *
 * <p>金额字符串输出，单位元，避免前端数值精度丢失；销售额按订单创建时间归期，
 * 退款金额按售后完成时间归期，两者不做净额抵扣。
 */
@Schema(description = "商品销售概览")
public record ProductSalesSummaryRes(
        @Schema(description = "产生销售的SPU去重数") long spuCount,
        @Schema(description = "产生销售的SKU去重数") long skuCount,
        @Schema(description = "已售件数") long saleQuantity,
        @Schema(description = "已售实付金额，元") String saleAmount,
        @Schema(description = "订单行已退货件数合计") long refundQuantity,
        @Schema(description = "已完成退款金额，元") String refundAmount,
        @Schema(description = "涉及订单去重数") long orderCount)
        implements Serializable {}
