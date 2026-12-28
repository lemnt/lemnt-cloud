package com.lemnt.product.adapter.admin.product.req;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.format.annotation.DateTimeFormat;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 后台商品评价分页请求。
 */
@Schema(description = "后台商品评价分页请求")
public record ProductCommentPageReq(
        @Schema(description = "SPU编号，可空") @Positive Long spuId,
        @Schema(description = "会员ID，可空") @Positive Long memberId,
        @Schema(description = "评分，可空") @Min(1) @Max(5) Integer score,
        @Schema(description = "显示状态，可空") Boolean visible,
        @Schema(description = "是否已回复，可空") Boolean replied,
        @Schema(description = "页码，默认1") @Min(1) @Max(1000000) Integer pageNum,
        @Schema(description = "每页数量，默认20，最多100") @Min(1) @Max(100) Integer pageSize,
        @Schema(description = "评价人昵称快照，模糊查询") @Size(max = 255) String userNickname,
        @Schema(description = "交易订单ID") @Positive Long orderId,
        @Schema(description = "业务订单号，精确查询") @Size(max = 40) String orderNo,
        @Schema(description = "商品名称快照，模糊查询") @Size(max = 255) String spuName,
        @Schema(description = "创建时间起，包含边界，ISO本地时间")
                @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
                LocalDateTime createTimeStart,
        @Schema(description = "创建时间止，包含边界，ISO本地时间")
                @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
                LocalDateTime createTimeEnd)
        implements Serializable {}
