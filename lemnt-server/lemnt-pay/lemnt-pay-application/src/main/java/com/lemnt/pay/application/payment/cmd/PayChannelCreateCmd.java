package com.lemnt.pay.application.payment.cmd;

import com.lemnt.pay.application.payment.dto.ChannelField;
import java.util.List;
import java.io.Serializable;
import java.math.BigDecimal;

/**
 * 新增支付渠道配置。
 */
public record PayChannelCreateCmd(
        String alias,
        String iconUrl,
        List<ChannelField> customFields,
        String orderNotifyUrl,
        String refundNotifyUrl,
        String code, Integer status, BigDecimal feeRate, String remark, String config)
        implements Serializable {}
