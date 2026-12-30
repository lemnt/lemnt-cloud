package com.lemnt.pay.application.payment.executor;

import com.lemnt.pay.application.payment.dto.PaymentChannelDTO;
import com.lemnt.pay.domain.channel.gateway.PayChannelConfigGateway;
import com.lemnt.pay.domain.channel.gateway.PaymentChannelGateway;
import com.lemnt.pay.domain.channel.model.PaymentChannel;
import com.lemnt.pay.application.payment.support.ChannelDefinitions;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * 小程序收银台可用的支付渠道：仅返回已启用的渠道配置。
 */
@Component
@RequiredArgsConstructor
public class MemberPaymentChannelQueryExe {
    private final PayChannelConfigGateway channels;
    private final PaymentChannelGateway gateway;

    public List<PaymentChannelDTO> execute() {
        return channels.listAll().stream()
                .filter(value -> Integer.valueOf(0).equals(value.status()))
                .map(value -> channel(value.code(), value.alias(), value.iconUrl()))
                .filter(value -> value != null)
                .distinct()
                .toList();
    }

    /**
     * 渠道配置创建时已校验编码，这里仍对未知编码跳过，避免展示无法支付的渠道。
     */
    private PaymentChannelDTO channel(String code, String alias, String iconUrl) {
        try {
            var channel = PaymentChannel.valueOf(code);
            if (channel == PaymentChannel.ALIPAY
                    || (channel != PaymentChannel.WALLET && !gateway.supports(channel.name()))) {
                return null;
            }
            return new PaymentChannelDTO(channel.name(), alias == null || alias.isBlank() ? channel.displayName() : alias,
                    iconUrl == null ? ChannelDefinitions.icon(code) : iconUrl);
        } catch (IllegalArgumentException | NullPointerException exception) {
            return null;
        }
    }
}
