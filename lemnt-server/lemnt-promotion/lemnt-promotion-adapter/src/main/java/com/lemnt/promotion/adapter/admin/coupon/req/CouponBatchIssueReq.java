package com.lemnt.promotion.adapter.admin.coupon.req;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;

@Schema(description = "后台确认发券批次，同次重试必须使用原请求编号与完全相同的参数")
public record CouponBatchIssueReq(
        @Schema(description = "同次确认的请求UUID")
                @NotBlank
                @Pattern(regexp = "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")
                String requestNo,
        @Schema(description = "优惠券模板编号") @NotNull @Positive Long templateId,
        @Schema(description = "预览返回的模板规则摘要") @NotBlank @Pattern(regexp = "[a-f0-9]{64}")
                String templateRuleHash,
        @Schema(description = "明确选择且不重复的会员编号，最多20人") @NotNull @Size(min = 1, max = 20)
                List<@NotNull @Positive Long> memberIds,
        @Schema(description = "每会员发放张数，1至10张，整批最多100张") @NotNull @Min(1) @Max(10)
                Integer quantity) {}
