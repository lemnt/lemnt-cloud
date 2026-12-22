package com.lemnt.order.adapter.admin.statistics.req;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import org.springframework.format.annotation.DateTimeFormat;

import java.io.Serializable;
import java.time.LocalDate;

/**
 * 交易统计区间查询。
 *
 * <p>{@code to} 含当天，与既有支付趋势接口一致；执行器展开为右开区间边界。
 */
@Schema(description = "交易统计区间查询")
public record TradeStatisticsReq(
        @Schema(description = "开始日期，包含当天", example = "2026-11-01")
                @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                @NotNull(message = "开始日期不能为空")
                LocalDate from,
        @Schema(description = "结束日期，包含当天", example = "2026-11-30")
                @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                @NotNull(message = "结束日期不能为空")
                LocalDate to)
        implements Serializable {}
