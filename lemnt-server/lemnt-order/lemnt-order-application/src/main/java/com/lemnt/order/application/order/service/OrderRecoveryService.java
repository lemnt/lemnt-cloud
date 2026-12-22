package com.lemnt.order.application.order.service;

import com.lemnt.order.application.brokerage.cmd.BrokerageWithdrawAuditCmd;
import com.lemnt.order.application.brokerage.service.BrokerageWithdrawService;
import com.lemnt.order.application.event.service.PaySuccessEventHandler;
import com.lemnt.order.application.event.service.RefundEffectService;
import com.lemnt.order.application.paymentrefund.executor.PaymentRefundCreateCmdExe;
import com.lemnt.order.domain.aftersale.gateway.AfterSaleGateway;
import com.lemnt.order.domain.order.gateway.OrderBenefitsProgressGateway;
import com.lemnt.order.domain.order.gateway.OrderEventHandler;
import com.lemnt.order.domain.order.gateway.OrderRecoveryGateway;
import com.lemnt.order.domain.order.model.OrderEvent;
import com.lemnt.order.domain.order.model.RecoveryCandidate;
import com.lemnt.order.domain.payment.gateway.TradePaymentGateway;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import lombok.Synchronized;
import lombok.extern.slf4j.Slf4j;

import java.util.List;
import java.util.function.Consumer;

/**
 * 崩溃恢复保留原幂等号，失败留在原持久化状态供下一轮或人工排查。
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class OrderRecoveryService {
    private static final int BATCH = 50;
    private final OrderRecoveryGateway pending;
    private final OrderRemoteService orders;
    private final PaymentRefundCreateCmdExe refunds;
    private final BrokerageWithdrawService withdrawals;
    private final PaySuccessEventHandler paymentConfirmation;

    private final TradePaymentGateway payments;
    private final OrderCloseService closing;
    private final OrderBenefitsProgressGateway progress;
    private final OrderEventHandler handler;
    private final AfterSaleGateway sales;
    private final RefundEffectService refundEffects;

    private long paymentCursor, paidCursor, refundCursor, withdrawalCursor;
    private long closedCursor, returnedCursor;
    private final Object effectsLock = new Object();

    /** 单实例串行推进各自游标。失败单下轮回绕重试，整批执行后再通知调度器失败。 */
    public synchronized void execute() {
        int failures = 0;
        var paymentsPage = pending.pendingPaymentConfirmation(paymentCursor, BATCH);
        failures += recover(paymentsPage, this::recoverPayment);
        paymentCursor = next(paymentsPage);
        var paid = pending.pendingPaid(paidCursor, BATCH);
        failures += recover(paid, orders::paid);
        paidCursor = next(paid);
        var refundsPage = pending.pendingRefunds(refundCursor, BATCH);
        failures += recover(refundsPage, refunds::execute);
        refundCursor = next(refundsPage);
        var ids = pending.pendingWithdrawals(withdrawalCursor, BATCH);
        for (var id : ids) {
            try {
                withdrawals.audit(new BrokerageWithdrawAuditCmd(id, true, null, null));
            } catch (RuntimeException e) {
                log.warn("佣金提现入账待重试，id={}", id, e);
                failures++;
            }
        }
        withdrawalCursor = ids.size() < BATCH ? 0 : ids.get(ids.size() - 1);
        if (failures > 0) throw new IllegalStateException("订单恢复失败笔数：" + failures);
    }

    /** 历史终态对账单独调度，避免远程回执查询拖慢资金恢复。只重放未完成的业务动作。 */
    @Synchronized("effectsLock")
    public void recoverEffects() {
        var closed = pending.closedOrders(closedCursor, BATCH);
        int failures =
                recover(
                        closed,
                        no -> {
                            if (!progress.closed(no)) handler.handle(OrderEvent.closed(no));
                        });
        closedCursor = next(closed);
        var returned = pending.completedRefunds(returnedCursor, BATCH);
        failures +=
                recover(
                        returned,
                        no -> {
                            var sale = sales.afterSale(no);
                            if (sale == null) throw new IllegalStateException("售后单缺失");
                            if (!progress.refunded(sale)) handler.handle(refundEffects.event(sale));
                        });
        returnedCursor = next(returned);
        if (failures > 0) throw new IllegalStateException("权益对账失败笔数：" + failures);
    }

    /** 资金关单已提交但订单事务回滚时，复用原关单锁和渠道校验，禁止只凭超时释放资源。 */
    private void recoverPayment(String no) {
        if (payments.closedUnpaid(no)) {
            if (!closing.execute(no)) throw new IllegalStateException("支付已关闭，订单状态需对账");
        } else paymentConfirmation.recover(no);
    }

    /** 每条独立事务，单条异常不能阻断后续记录。 */
    private int recover(List<RecoveryCandidate> rows, Consumer<String> action) {
        int failures = 0;
        for (var row : rows) {
            try {
                action.accept(row.bizNo());
            } catch (RuntimeException e) {
                log.warn("交易恢复待重试，bizNo={}", row.bizNo(), e);
                failures++;
            }
        }
        return failures;
    }

    /** 扫描到末尾后重新从头核对，重启时允许幂等重扫。 */
    private long next(List<RecoveryCandidate> rows) {
        return rows.size() < BATCH ? 0 : rows.get(rows.size() - 1).id();
    }
}
