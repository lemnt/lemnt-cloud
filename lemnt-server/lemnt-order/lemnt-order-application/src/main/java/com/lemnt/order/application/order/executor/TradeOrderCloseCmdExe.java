package com.lemnt.order.application.order.executor;

import com.lemnt.order.application.order.service.OrderCloseService;
import com.lemnt.order.domain.order.model.TradeOperator;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * 关单本地事务提交后，异步发送库存与优惠券统一回滚补偿。
 */
@Component
@RequiredArgsConstructor
public class TradeOrderCloseCmdExe {
    private final OrderCloseService orders;

    /**
     * 关单事务内发送半消息，提交后才能消费。
     */
    public boolean execute(String orderNo) {
        return orders.execute(orderNo);
    }

    /**
     * 本人取消未支付订单，事务提交后发送统一回滚补偿。
     */
    public boolean executeForMember(Long memberId, String orderNo) {
        return orders.execute(orderNo, TradeOperator.member(memberId));
    }
}
