package com.lemnt.pay.adapter.admin.paychannel.res;

import io.swagger.v3.oas.annotations.media.Schema;

import com.lemnt.pay.application.payment.dto.ChannelField;
import java.util.List;
import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 支付渠道配置响应，仅返回允许展示的参数，密钥统一脱敏。
 */
@Schema(description = "支付渠道配置响应")
public record PayChannelConfigRes(
        @Schema(description = "渠道配置编号") Long id,
        String alias,
        String iconUrl,
        List<ChannelField> customFields,
        String orderNotifyUrl,
        String refundNotifyUrl,
        @Schema(description = "渠道编码") String code,
        @Schema(description = "状态：0启用、1停用") Integer status,
        @Schema(description = "渠道费率百分比") BigDecimal feeRate,
        @Schema(description = "备注") String remark,
        @Schema(description = "是否已保存渠道配置") boolean configConfigured,
        java.util.Map<String, String> parameters,
        @Schema(description = "创建时间") LocalDateTime createTime)
        implements Serializable {}
