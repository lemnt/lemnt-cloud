package com.lemnt.order.application.event.service;

import com.lemnt.order.application.aftersale.service.AfterSaleRefundCoordinator;
import com.lemnt.order.domain.aftersale.gateway.AfterSaleGateway;
import com.lemnt.order.domain.paymentrefund.gateway.PaymentRefundGateway;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.util.Objects;

/**
 * 支付退款消息只触发原冻结售后完成，不能从消息或当前配置重新决定退款金额。
 */
@Component
@RequiredArgsConstructor
public class PayRefundSuccessEventHandler {
    private final PaymentRefundGateway refunds;
    private final AfterSaleGateway afterSales;
    private final AfterSaleRefundCoordinator coordinator;

    /** 通知只定位售后，按原冻结方案与已成功退款流水完成售后。 */
    @Transactional(rollbackFor = Exception.class, isolation = Isolation.READ_COMMITTED)
    public void confirm(String orderNo, String afterSaleNo, String refundNo) {
        var fact = refunds.findByAfterSaleNo(afterSaleNo);
        if (fact == null
                || !"SUCCESS".equals(fact.status())
                || !Objects.equals(fact.refundNo(), refundNo)
                || !Objects.equals(fact.orderNo(), orderNo)) {
            throw new IllegalStateException("原退款流水与通知不一致");
        }
        coordinator.cashSucceeded(fact);
    }
}
