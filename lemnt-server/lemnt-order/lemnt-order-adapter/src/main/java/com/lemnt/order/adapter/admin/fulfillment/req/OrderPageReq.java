package com.lemnt.order.adapter.admin.fulfillment.req;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import org.springframework.format.annotation.DateTimeFormat;

import java.io.Serializable;
import java.time.LocalDate;

/** 订单分页请求。 */
@Schema(description = "Order分页查询")
public record OrderPageReq(
        @Schema(description = "精确订单编号，可空") @Size(max = 40) String orderNo,
        @Schema(description = "状态筛选，可空") @Size(max = 20) String status,
        @Schema(description = "精确会员编号，可空") @Min(1) Long memberId,
        @Schema(description = "下单开始日期，包含当天") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                LocalDate from,
        @Schema(description = "下单结束日期，包含当天") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                LocalDate to,
        @Schema(description = "页码，从1开始，默认1") @Min(1) @Max(1000000) Integer pageNum,
        @Schema(description = "每页数量，默认20，最大100") @Min(1) @Max(100) Integer pageSize,
        @Schema(description = "精确运单号，可空") @Size(max = 100) String trackingNo,
        @Schema(description = "配送方式：1快递（含历史未指定）、2自提") @Min(1) @Max(2) Integer deliveryType)
        implements Serializable {
    public OrderPageReq(
            String orderNo,
            String status,
            Long memberId,
            LocalDate from,
            LocalDate to,
            Integer pageNum,
            Integer pageSize) {
        this(orderNo, status, memberId, from, to, pageNum, pageSize, null, null);
    }

    public OrderPageReq(String orderNo, String status, Integer pageNum, Integer pageSize) {
        this(orderNo, status, null, null, null, pageNum, pageSize);
    }
}
