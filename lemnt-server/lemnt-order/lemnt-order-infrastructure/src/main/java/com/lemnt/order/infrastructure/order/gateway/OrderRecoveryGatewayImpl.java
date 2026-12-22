package com.lemnt.order.infrastructure.order.gateway;

import com.lemnt.order.domain.order.gateway.OrderRecoveryGateway;
import com.lemnt.order.domain.order.model.RecoveryCandidate;
import com.lemnt.order.infrastructure.order.mapper.OrderRecoveryMapper;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.util.List;

/**
 * 扫描只决定候选，执行时仍在原行锁下核验状态。
 */
@Component
@RequiredArgsConstructor
public class OrderRecoveryGatewayImpl implements OrderRecoveryGateway {
    private final OrderRecoveryMapper mapper;

    private int limit(int size) {
        return Math.min(Math.max(size, 1), 100);
    }

    @Override
    public List<RecoveryCandidate> pendingPaymentConfirmation(long afterId, int size) {
        return mapper.pendingPaymentConfirmation(afterId, limit(size));
    }

    public List<RecoveryCandidate> pendingPaid(long afterId, int size) {
        return mapper.pendingPaid(afterId, limit(size));
    }

    public List<RecoveryCandidate> pendingRefunds(long afterId, int size) {
        return mapper.pendingRefunds(afterId, limit(size));
    }

    public List<Long> pendingWithdrawals(long afterId, int size) {
        return mapper.pendingWithdrawals(afterId, limit(size));
    }

    /** 核对关单后的库存、营销和积分释放。 */
    public List<RecoveryCandidate> closedOrders(long afterId, int size) {
        return mapper.closedOrders(afterId, limit(size));
    }

    /** 按售后号核对退款后权益。 */
    public List<RecoveryCandidate> completedRefunds(long afterId, int size) {
        return mapper.completedRefunds(afterId, limit(size));
    }
}
