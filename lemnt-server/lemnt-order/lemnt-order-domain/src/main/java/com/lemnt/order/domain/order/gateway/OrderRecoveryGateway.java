package com.lemnt.order.domain.order.gateway;

import com.lemnt.order.domain.order.model.RecoveryCandidate;

import java.util.List;

/**
 * 读取持久化待处理事实，恢复只复用原订单、售后及提现编号。
 */
public interface OrderRecoveryGateway {
    List<RecoveryCandidate> pendingPaymentConfirmation(long afterId, int size);

    List<RecoveryCandidate> pendingPaid(long afterId, int size);

    List<RecoveryCandidate> pendingRefunds(long afterId, int size);

    List<Long> pendingWithdrawals(long afterId, int size);

    /** 核对关单后的库存、营销和积分释放。 */
    List<RecoveryCandidate> closedOrders(long afterId, int size);

    /** 按售后号核对退款后权益。 */
    List<RecoveryCandidate> completedRefunds(long afterId, int size);
}
