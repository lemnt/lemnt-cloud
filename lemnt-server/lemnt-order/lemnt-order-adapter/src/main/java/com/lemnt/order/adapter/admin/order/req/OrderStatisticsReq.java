package com.lemnt.order.adapter.admin.order.req;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import org.springframework.format.annotation.DateTimeFormat;

import java.io.Serializable;
import java.time.LocalDate;

/** 订单统计请求，不传筛选项统计全部订单。日期为订单创建日期，包含当天。 */
@Schema(description = "订单统计请求")
public record OrderStatisticsReq(
        @Schema(description = "精确订单编号，可空") @Size(max = 40) String orderNo,
        @Schema(description = "状态筛选，可空") @Size(max = 20) String status,
        @Schema(description = "精确会员编号，可空") @Min(1) Long memberId,
        @Schema(description = "下单开始日期，包含当天") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                LocalDate from,
        @Schema(description = "下单结束日期，包含当天") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                LocalDate to,
        @Schema(description = "精确运单号，可空") @Size(max = 100) String trackingNo,
        @Schema(description = "配送方式：1快递（含历史未指定）、2自提") @Min(1) @Max(2) Integer deliveryType)
        implements Serializable {
    public OrderStatisticsReq(
            String orderNo, String status, Long memberId, LocalDate from, LocalDate to) {
        this(orderNo, status, memberId, from, to, null, null);
    }

    public OrderStatisticsReq(String orderNo) {
        this(orderNo, null, null, null, null);
    }
}
