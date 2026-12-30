package com.lemnt.pay.adapter.admin.payment.converter;

import com.lemnt.pay.adapter.admin.payment.res.PaymentChannelRes;
import com.lemnt.pay.application.payment.dto.PaymentChannelDTO;
import com.lemnt.pay.application.payment.support.ChannelDefinitions;

/**
 * 支付渠道展示转换。
 */
public final class PaymentChannelResConverter {
    private PaymentChannelResConverter() {}

    /**
     * 转换渠道展示字段。
     */
    public static PaymentChannelRes toRes(PaymentChannelDTO value, boolean sandbox) {
        return new PaymentChannelRes(value.code(), value.name(), value.iconUrl(),
                ChannelDefinitions.selectable(value.code(), sandbox), ChannelDefinitions.fields(value.code()));
    }
}
