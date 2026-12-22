package com.lemnt.order.adapter.admin.statistics.req;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import org.springframework.format.annotation.DateTimeFormat;

import java.io.Serializable;
import java.time.LocalDate;

/**
 * 商品销售排行分页查询。
 *
 * <p>{@code to} 含当天，与区间查询一致；{@code sort} 只接受白名单值，实际排序列在 Mapper 内
 * 按枚举匹配，不接受任意字段名，避免拼接入参导致注入。空分页由转换器补默认值。
 */
@Schema(description = "商品销售排行分页查询")
public record ProductSalesRankReq(
        @Schema(description = "开始日期，包含当天", example = "2026-11-01")
                @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                @NotNull(message = "开始日期不能为空")
                LocalDate from,
        @Schema(description = "结束日期，包含当天", example = "2026-11-30")
                @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                @NotNull(message = "结束日期不能为空")
                LocalDate to,
        @Schema(description = "排序维度：QUANTITY销量、AMOUNT销售额，默认QUANTITY")
                @Pattern(regexp = "^$|QUANTITY|AMOUNT", message = "排序维度不合法")
                String sort,
        @Schema(description = "页码，默认1") @Min(1) Integer pageNum,
        @Schema(description = "每页数量，默认20，上限100") @Min(1) @Max(100) Integer pageSize)
        implements Serializable {}
