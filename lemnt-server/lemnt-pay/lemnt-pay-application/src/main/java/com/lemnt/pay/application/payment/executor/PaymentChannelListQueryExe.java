package com.lemnt.pay.application.payment.executor;

import com.lemnt.pay.application.payment.dto.PaymentChannelDTO;
import com.lemnt.pay.domain.channel.model.PaymentChannel;
import org.springframework.stereotype.Component;

import com.lemnt.pay.application.payment.support.ChannelDefinitions;
import java.util.List;

/**
 * 支持的支付渠道展示查询。
 */
@Component
public class PaymentChannelListQueryExe {
    /**
     * 与支付单创建复用同一渠道定义。
     */
    public List<PaymentChannelDTO> execute() {
        return ChannelDefinitions.channels().stream()
                .map(channel -> new PaymentChannelDTO(channel.name(), channel.displayName(), ChannelDefinitions.icon(channel.name())))
                .toList();
    }
}
