package com.lemnt.order.application.dubbo;

import com.lemnt.order.application.aftersale.service.FailedGroupRefundService;
import com.lemnt.order.application.event.service.RefundEffectService;
import com.lemnt.order.application.paymentrefund.executor.PaymentRefundCreateCmdExe;
import com.lemnt.order.client.FailedGroupOrderClient;
import com.lemnt.order.domain.aftersale.gateway.AfterSaleGateway;
import com.lemnt.order.domain.aftersale.gateway.FailedGroupProofGateway;
import com.lemnt.order.domain.order.gateway.OrderEventHandler;

import lombok.RequiredArgsConstructor;

import org.apache.dubbo.config.annotation.DubboService;

/** 无 HTTP 入口，不接受任何退款参数；回查营销一次租约/双失败终态，再由订单独立核验。 */
@DubboService
@RequiredArgsConstructor
public class FailedGroupOrderClientImpl implements FailedGroupOrderClient {
    private final FailedGroupProofGateway source;
    private final FailedGroupRefundService service;
    private final PaymentRefundCreateCmdExe refunds;
    private final AfterSaleGateway sales;
    private final RefundEffectService refundEffects;
    private final OrderEventHandler events;

    public String advance(long recordId, String lease) {
        if (recordId <= 0 || lease == null || lease.length() != 36) return "REVIEW_PROOF";
        var proof = source.verify(recordId, lease);
        if (proof == null || proof.recordId() != recordId) return "REVIEW_PROOF";
        var step = service.step(proof);
        // 订单行锁、申请、审批和首次投递标记已经提交，持锁期间不反调支付。
        if (step.dispatchNo() != null) refunds.execute(step.dispatchNo());
        if (step.effectNo() != null) {
            // 使用同一售后号及原单冻结明细恢复；售后权益异常不能重新触发资金退款。
            var event = refundEffects.event(sales.afterSale(step.effectNo()));
            if (!events.committed(event)) throw new IllegalStateException("售后权益事件未提交");
            events.handle(event);
        }
        return step.result();
    }
}
