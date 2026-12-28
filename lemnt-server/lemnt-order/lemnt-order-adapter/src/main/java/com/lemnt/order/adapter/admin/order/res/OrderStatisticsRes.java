package com.lemnt.order.adapter.admin.order.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;
import java.math.BigDecimal;

/**
 * 订单统计结果。
 */
@Schema(description = "订单统计结果")
public record OrderStatisticsRes(
        @Schema(description = "订单数量") long orderCount,
        @Schema(description = "订单应付金额合计，单位元，非净收入") BigDecimal orderPayPrice)
        implements Serializable {}
