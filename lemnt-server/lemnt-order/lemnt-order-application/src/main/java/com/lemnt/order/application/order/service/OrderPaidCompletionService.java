package com.lemnt.order.application.order.service;

import com.lemnt.order.application.brokerage.service.BrokerageService;
import com.lemnt.order.domain.order.gateway.TradeOrderGateway;
import com.lemnt.order.domain.promotion.gateway.PromotionOrderGateway;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.util.Set;

/**
 * 支付权益与分佣完成标记同事务提交，避免重复发放。
 */
@Component
@RequiredArgsConstructor
public class OrderPaidCompletionService {
    private final OrderPersistenceService orders;
    private final TradeOrderGateway orderGateway;
    private final PromotionOrderGateway activities;
    private final BrokerageService brokerage;

    @Transactional(rollbackFor = Exception.class)
    public void finish(String no, Long activityRecord) {
        var o = orders.findByOrderNoForUpdate(no);
        if (o == null || !Set.of("PAID", "SHIPPED", "COMPLETED").contains(o.status()))
            throw new IllegalStateException("订单尚未支付");
        if (orderGateway.paidEffectsApplied(no)) return;
        var a = activities.lockByOrderNo(no);
        if (a != null && "COMBINATION".equals(a.activityType())) {
            if (activityRecord == null) throw new IllegalStateException("拼团参与结果尚未确认");
            if (a.activityRecordId() != null && !a.activityRecordId().equals(activityRecord))
                throw new IllegalStateException("拼团参与记录不一致");
            if (a.activityRecordId() == null && !activities.bindRecord(no, activityRecord))
                throw new IllegalStateException("拼团参与结果写入冲突");
        }
        // 拼团、秒杀、砍价不参与推广分佣。
        if (a == null || !Set.of("COMBINATION", "SECKILL", "BARGAIN").contains(a.activityType())) {
            brokerage.addOrderCommission(no);
        }
        orderGateway.markPaidEffectsApplied(no);
    }
}
