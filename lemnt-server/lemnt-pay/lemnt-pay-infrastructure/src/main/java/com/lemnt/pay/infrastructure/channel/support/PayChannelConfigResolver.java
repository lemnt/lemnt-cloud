package com.lemnt.pay.infrastructure.channel.support;

import com.lemnt.pay.domain.channel.gateway.PayChannelConfigGateway;
import com.lemnt.pay.domain.channel.model.PayChannelConfig;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 按渠道编码解析配置：渠道启停与唯一性由同一处判定。
 */
@Component
@RequiredArgsConstructor
public class PayChannelConfigResolver {
    private final PayChannelConfigGateway configs;

    /**
     * 匹配唯一启用的渠道配置；应用或配置缺失、重复时返回空。
     *
     * @param channel 渠道编码
     * @return 渠道配置，无法唯一确定时为 null
     */
    public PayChannelConfig resolve(String channel) {
        if (channel == null || channel.isBlank()) {
            return null;
        }
        var matching =
                configs.listAll().stream()
                        .filter(
                                config ->
                                        channel.equals(config.code())
                                                && Integer.valueOf(0).equals(config.status()))
                        .toList();
        return matching.size() == 1 ? matching.get(0) : null;
    }
}
