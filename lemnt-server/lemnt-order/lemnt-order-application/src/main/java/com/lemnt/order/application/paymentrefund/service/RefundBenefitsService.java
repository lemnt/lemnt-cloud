package com.lemnt.order.application.paymentrefund.service;

import com.lemnt.order.domain.aftersale.gateway.AfterSaleGateway;
import com.lemnt.order.domain.order.gateway.OrderEffectGateway;
import com.lemnt.order.domain.paymentrefund.model.PaymentRefund;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

/**
 * 支付退款成功后的售后收尾入口：按当前整单状态复核售后事实，不重算旧售后的冻结权益。
 */
@Component
@RequiredArgsConstructor
public class RefundBenefitsService {
    private final AfterSaleGateway afterSales;
    private final OrderEffectGateway effects;

    @Transactional(rollbackFor = Exception.class)
    public void complete(PaymentRefund v) {
        if (!"SUCCESS".equals(v.status())) return;
        completeAfterSale(v.afterSaleNo());
    }

    @Transactional(rollbackFor = Exception.class)
    public void completeAfterSale(String no) {
        var af = afterSales.afterSale(no);
        if (af == null || !"REFUNDED".equals(af.status()))
            throw new IllegalStateException("售后尚未完成");
        // 权益由退款事务消息处理，本入口仅确认售后事实。
    }
}
