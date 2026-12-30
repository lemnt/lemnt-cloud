package com.lemnt.pay.application.payment.cmd;

import com.lemnt.pay.application.payment.dto.ChannelField;
import java.util.List;
import java.io.Serializable;
import java.math.BigDecimal;

/**
 * 修改支付渠道配置，渠道编码不可修改。
 */
public record PayChannelUpdateCmd(
        Long id, String alias,
        String iconUrl,
        List<ChannelField> customFields,
        String orderNotifyUrl,
        String refundNotifyUrl,
        Integer status, BigDecimal feeRate, String remark, String config)
        implements Serializable {}
