package com.lemnt.order.adapter.admin.fulfillment.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;
import java.util.Map;

@Schema(description = "后台订单状态分组计数")
public record AdminOrderStatusCountsRes(
        @Schema(description = "符合非状态筛选条件的订单总数") long total,
        @Schema(description = "按真实订单状态分组的数量，缺少的状态代表0") Map<String, Long> counts)
        implements Serializable {}
