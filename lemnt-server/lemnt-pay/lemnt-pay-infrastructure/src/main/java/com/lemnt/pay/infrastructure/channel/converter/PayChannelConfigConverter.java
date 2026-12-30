package com.lemnt.pay.infrastructure.channel.converter;

import com.lemnt.pay.domain.channel.model.PayChannelConfig;
import com.lemnt.pay.infrastructure.channel.dataobject.PayChannelConfigDO;

/**
 * 支付渠道配置与表字段转换。
 */
public final class PayChannelConfigConverter {
    private PayChannelConfigConverter() {}

    /**
     * 读取业务对象。
     */
    public static PayChannelConfig toEntity(PayChannelConfigDO row) {
        if (row == null) {
            return null;
        }
        return new PayChannelConfig(
                row.getId(),
                row.getAlias(),
                row.getIconUrl(),
                row.getCustomFields(),
                row.getOrderNotifyUrl(),
                row.getRefundNotifyUrl(),
                row.getCode(),
                row.getStatus(),
                row.getFeeRate(),
                row.getRemark(),
                row.getConfig(),
                row.getCreateTime());
    }

    /**
     * 写入表字段。
     */
    public static PayChannelConfigDO toDO(PayChannelConfig value) {
        var row = new PayChannelConfigDO();
        row.setId(value.id());
        row.setAlias(value.alias());
        row.setIconUrl(value.iconUrl());
        row.setCustomFields(value.customFields());
        row.setOrderNotifyUrl(value.orderNotifyUrl());
        row.setRefundNotifyUrl(value.refundNotifyUrl());
        row.setCode(value.code());
        row.setStatus(value.status());
        row.setFeeRate(value.feeRate());
        row.setRemark(value.remark());
        row.setConfig(value.config());
        return row;
    }
}
