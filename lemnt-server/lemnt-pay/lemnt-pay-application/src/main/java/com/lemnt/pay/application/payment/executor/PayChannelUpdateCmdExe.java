package com.lemnt.pay.application.payment.executor;

import com.lemnt.pay.application.payment.cmd.PayChannelUpdateCmd;
import com.lemnt.pay.application.payment.support.PayConfigRules;
import com.lemnt.pay.application.payment.support.ChannelDefinitions;
import com.lemnt.pay.domain.channel.gateway.PayChannelConfigGateway;
import com.lemnt.pay.domain.channel.model.PayChannelConfig;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * 修改支付渠道配置，渠道编码保持不变。
 */
@Component
@RequiredArgsConstructor
public class PayChannelUpdateCmdExe {
    private final PayChannelConfigGateway channels;

    @Transactional(rollbackFor = Exception.class)
    public boolean execute(PayChannelUpdateCmd cmd) {
        if (cmd == null || cmd.id() == null || cmd.id() <= 0) {
            throw new IllegalArgumentException("渠道配置编号不合法");
        }
        var existing = channels.find(cmd.id());
        if (existing == null) {
            throw new IllegalArgumentException("渠道配置不存在");
        }
        PayConfigRules.status(cmd.status());
        String custom = ChannelDefinitions.validate(existing.code(), cmd.customFields(), existing.customFields());
        String config = PayConfigRules.config(existing.code(), cmd.config(), existing.config(), cmd.status(), custom);
        var value =
                new PayChannelConfig(
                        existing.id(),
                        PayConfigRules.optional(cmd.alias(), 64, "渠道别名"),
                        PayConfigRules.url(cmd.iconUrl(), "渠道图标", 500),
                        custom,
                        PayConfigRules.url(cmd.orderNotifyUrl(), "支付业务通知地址"),
                        PayConfigRules.url(cmd.refundNotifyUrl(), "退款业务通知地址"),
                        existing.code(),
                        cmd.status(),
                        PayConfigRules.feeRate(cmd.feeRate()),
                        PayConfigRules.optional(cmd.remark(), 255, "备注"),
                        config,
                        existing.createTime());
        return channels.update(value);
    }
}
