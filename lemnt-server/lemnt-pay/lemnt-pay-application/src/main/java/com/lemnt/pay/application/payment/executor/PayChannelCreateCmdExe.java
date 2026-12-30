package com.lemnt.pay.application.payment.executor;

import com.lemnt.pay.application.payment.cmd.PayChannelCreateCmd;
import com.lemnt.pay.application.payment.converter.PayConfigDTOConverter;
import com.lemnt.pay.application.payment.dto.PayChannelConfigDTO;
import com.lemnt.pay.application.payment.support.PayConfigRules;
import com.lemnt.pay.application.payment.support.ChannelDefinitions;
import com.lemnt.pay.domain.channel.gateway.PayChannelConfigGateway;
import com.lemnt.pay.domain.channel.model.PayChannelConfig;
import com.lemnt.pay.domain.channel.model.PaymentChannel;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.transaction.annotation.Transactional;

/**
 * 新增支付渠道配置。
 */
@Component
@RequiredArgsConstructor
public class PayChannelCreateCmdExe {
    private final PayChannelConfigGateway channels;
    @Value("${payment.sandbox.enabled:false}")
    private boolean sandbox;

    @Transactional(rollbackFor = Exception.class)
    public PayChannelConfigDTO execute(PayChannelCreateCmd cmd) {
        if (cmd == null) throw new IllegalArgumentException("渠道参数不能为空");
        String code = PayConfigRules.channelCode(cmd.code());
        if (!ChannelDefinitions.selectable(code, sandbox)) throw new IllegalArgumentException("当前环境不支持该渠道");
        PayConfigRules.status(cmd.status());
        String custom = ChannelDefinitions.validate(code, cmd.customFields(), null);
        if (channels.exists(code, null)) {
            throw new IllegalStateException("渠道编码已存在");
        }
        if (!PaymentChannel.WALLET.name().equals(code) && channels.referenced(code)) {
            throw new IllegalStateException("该渠道仍存在历史支付，必须先核对恢复原商户配置");
        }
        var value =
                new PayChannelConfig(
                        null,
                        PayConfigRules.optional(cmd.alias(), 64, "渠道别名"),
                        PayConfigRules.icon(cmd.iconUrl()),
                        custom,
                        PayConfigRules.url(cmd.orderNotifyUrl(), "支付业务通知地址"),
                        PayConfigRules.url(cmd.refundNotifyUrl(), "退款业务通知地址"),
                        code,
                        cmd.status(),
                        PayConfigRules.feeRate(cmd.feeRate()),
                        PayConfigRules.optional(cmd.remark(), 255, "备注"),
                        PayConfigRules.config(code, cmd.config(), null, cmd.status(), custom),
                        null);
        return PayConfigDTOConverter.payChannel(channels.insert(value));
    }
}
