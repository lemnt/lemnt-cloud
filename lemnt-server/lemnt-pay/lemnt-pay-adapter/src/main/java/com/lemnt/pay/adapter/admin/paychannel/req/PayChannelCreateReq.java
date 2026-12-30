package com.lemnt.pay.adapter.admin.paychannel.req;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.*;

import com.lemnt.pay.application.payment.dto.ChannelField;
import java.util.List;
import java.io.Serializable;
import java.math.BigDecimal;

/**
 * 新增支付渠道配置请求。
 */
@Schema(description = "新增支付渠道配置请求")
public record PayChannelCreateReq(
        String alias,
        String iconUrl,
        List<ChannelField> customFields,
        String orderNotifyUrl,
        String refundNotifyUrl,
        @Schema(description = "渠道编码：WECHAT、WALLET、SANDBOX（仅联调）") @NotBlank @Size(max = 32)
                String code,
        @Schema(description = "状态：0启用、1停用") @NotNull @Min(0) @Max(1) Integer status,
        @Schema(description = "渠道费率百分比，0-100")
                @DecimalMin("0.00")
                @DecimalMax("100.00")
                @Digits(integer = 3, fraction = 2)
                BigDecimal feeRate,
        @Schema(description = "备注") @Size(max = 255) String remark,
        @Schema(description = "渠道配置 JSON 文本") @Size(max = 16000) String config)
        implements Serializable {}
