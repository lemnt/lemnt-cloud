package com.lemnt.promotion.infrastructure.promotion.gateway;

import com.lemnt.promotion.domain.promotion.gateway.SeckillQuotaGateway;
import com.lemnt.promotion.infrastructure.promotion.mapper.SeckillQuotaMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class SeckillQuotaGatewayImpl implements SeckillQuotaGateway {
    private final SeckillQuotaMapper mapper;

    public boolean ready(Long activityId) {
        return mapper.ready(activityId) == 1;
    }

    public void markReady(Long activityId) {
        if (mapper.markReady(activityId) != 1) throw new IllegalStateException("秒杀限购账本初始化失败");
    }

    public long used(Long activityId, Long memberId) {
        return mapper.used(activityId, memberId);
    }

    public void reserve(String orderNo, Long activityId, Long memberId, int quantity) {
        if (mapper.reserve(orderNo, activityId, memberId, quantity) != 1)
            throw new IllegalStateException("秒杀限购冻结失败");
    }

    public void release(String orderNo, Long activityId, Long memberId) {
        // 存量已冻结订单可能缺失新表记录；仅原订单行允许释放。
        mapper.release(orderNo, activityId, memberId);
    }
}
