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
        return resolve(channel, true);
    }

    /** 停用只限制收款入口，不影响历史资金核验与结算。 */
    public PayChannelConfig resolveExisting(String channel) {
        return resolve(channel, false);
    }

    /** 在资金事务中复核启用状态，配置删除/修改与首次写入必须串行。 */
    public PayChannelConfig lockEnabled(String channel) {
        var candidate = resolve(channel);
        if (candidate == null) throw new IllegalStateException("支付渠道未启用");
        var current = configs.lock(candidate.id());
        if (current == null || !channel.equals(current.code()) || !Integer.valueOf(0).equals(current.status()))
            throw new IllegalStateException("支付渠道未启用");
        return current;
    }

    private PayChannelConfig resolve(String channel, boolean enabledOnly) {
        if (channel == null || channel.isBlank()) {
            return null;
        }
        var matching =
                configs.listAll().stream()
                        .filter(
                                config ->
                                        channel.equals(config.code())
                                                && (!enabledOnly || Integer.valueOf(0).equals(config.status())))
                        .toList();
        return matching.size() == 1 ? matching.get(0) : null;
    }
}
