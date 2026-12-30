package com.lemnt.pay.application.payment.executor;

import com.lemnt.pay.domain.channel.gateway.PayChannelConfigGateway;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/**
 * 删除支付渠道配置。
 */
@Component
@RequiredArgsConstructor
public class PayChannelDeleteCmdExe {
    private final PayChannelConfigGateway channels;

    @Transactional(rollbackFor = Exception.class, isolation = Isolation.READ_COMMITTED)
    public boolean execute(Long id) {
        if (id == null || id <= 0) {
            throw new IllegalArgumentException("渠道配置编号不合法");
        }
        var existing = channels.lock(id);
        if (existing == null) {
            throw new IllegalArgumentException("渠道配置不存在");
        }
        if (channels.referenced(existing.code())) {
            throw new IllegalStateException("已有历史支付单，请停用渠道，不可删除原配置");
        }
        return channels.delete(id);
    }
}
