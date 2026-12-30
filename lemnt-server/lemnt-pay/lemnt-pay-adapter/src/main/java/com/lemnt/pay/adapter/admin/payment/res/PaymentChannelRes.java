package com.lemnt.pay.adapter.admin.payment.res;

import io.swagger.v3.oas.annotations.media.Schema;

import com.lemnt.pay.application.payment.dto.ChannelField;
import java.util.List;
import java.io.Serializable;

/**
 * 支持的支付渠道。
 */
@Schema(description = "支持的支付渠道")
public record PaymentChannelRes(
        @Schema(description = "支付渠道编码") String code,
        @Schema(description = "支付渠道名称") String name, String defaultIcon, boolean selectable,
        List<ChannelField> fields)
        implements Serializable {}
