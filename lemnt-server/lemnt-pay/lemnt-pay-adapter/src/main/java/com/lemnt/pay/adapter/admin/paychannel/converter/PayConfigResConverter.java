package com.lemnt.pay.adapter.admin.paychannel.converter;

import com.lemnt.common.sensitive.utils.DesensitizedUtil;
import com.lemnt.pay.application.payment.support.PayConfigRules;
import com.lemnt.pay.application.payment.support.ChannelDefinitions;
import com.lemnt.pay.adapter.admin.paychannel.res.PayChannelConfigRes;
import com.lemnt.pay.application.payment.dto.PayChannelConfigDTO;

/**
 * 支付渠道配置响应转换。
 */
public final class PayConfigResConverter {
    private PayConfigResConverter() {}

    public static PayChannelConfigRes payChannel(PayChannelConfigDTO value) {
        if (value == null) return null;
        var custom = ChannelDefinitions.custom(value.customFields());
        var parameters = PayConfigRules.display(value.code(), custom, value.config(), DesensitizedUtil::hidden);
        return new PayChannelConfigRes(
                value.id(),
                value.alias(),
                value.iconUrl(),
                custom,
                value.orderNotifyUrl(),
                value.refundNotifyUrl(),
                value.code(),
                value.status(),
                value.feeRate(),
                value.remark(),
                !parameters.isEmpty(),
                parameters,
                value.createTime());
    }
}
