package com.lemnt.order.adapter.admin.fulfillment.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;

/** 订单关联的精确业务单号。 */
@Schema(description = "订单主键及业务单号关联")
public record OrderReferenceRes(
        @Schema(description = "订单主键（精确十进制字符串）") String orderId,
        @Schema(description = "订单业务单号") String orderNo)
        implements Serializable {}
