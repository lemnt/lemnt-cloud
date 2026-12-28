package com.lemnt.order.adapter.admin.aftersale.req;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import org.springframework.format.annotation.DateTimeFormat;

import java.io.Serializable;
import java.time.LocalDate;

/**
 * 售后分页请求。
 */
@Schema(description = "售后分页请求")
public record AfterSalePageReq(
        @Schema(description = "精确订单编号") @Size(max = 40) String orderNo,
        @Schema(description = "精确售后单号") @Size(max = 40) String refundNo,
        @Schema(description = "精确会员编号") @Min(1) Long memberId,
        @Schema(description = "申请开始日期，包含当天") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                LocalDate from,
        @Schema(description = "申请结束日期，包含当天") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                LocalDate to,
        @Schema(description = "售后状态") @Size(max = 20) String status,
        @Schema(description = "页码默认1") @Min(1) @Max(1000000) Integer pageNum,
        @Schema(description = "每页数量默认20") @Min(1) @Max(100) Integer pageSize)
        implements Serializable {}
