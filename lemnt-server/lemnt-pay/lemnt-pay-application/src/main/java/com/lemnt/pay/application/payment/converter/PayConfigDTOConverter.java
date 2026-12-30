package com.lemnt.pay.application.payment.converter;

import com.lemnt.pay.application.payment.dto.PayChannelConfigDTO;
import com.lemnt.pay.domain.channel.model.PayChannelConfig;

/**
 * 支付渠道配置应用输出转换。
 */
public final class PayConfigDTOConverter {
    private PayConfigDTOConverter() {}

    public static PayChannelConfigDTO payChannel(PayChannelConfig value) {
        return value == null
                ? null
                : new PayChannelConfigDTO(
                        value.id(),
                        value.alias(),
                        value.iconUrl(),
                        value.customFields(),
                        value.orderNotifyUrl(),
                        value.refundNotifyUrl(),
                        value.code(),
                        value.status(),
                        value.feeRate(),
                        value.remark(),
                        value.config(),
                        value.createTime());
    }
}
