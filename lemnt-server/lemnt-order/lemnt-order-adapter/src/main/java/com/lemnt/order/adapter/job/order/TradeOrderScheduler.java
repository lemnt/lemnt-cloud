package com.lemnt.order.adapter.job.order;

import com.lemnt.order.application.order.executor.TradeOrderCloseCmdExe;
import com.lemnt.order.domain.order.gateway.TradeOrderGateway;
import com.lemnt.order.domain.order.model.TradeOrder;

import com.xxl.job.core.handler.annotation.XxlJob;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 订单超时关单任务，不负责消息投递或重试。
 */
@Component
public class TradeOrderScheduler {
    private static final Logger LOG = LoggerFactory.getLogger(TradeOrderScheduler.class);
    private final TradeOrderCloseCmdExe tradeOrderCloseCmdExe;
    private final TradeOrderGateway tradeOrderGateway;

    private static final int BATCH = 50;
    private long reservingCursor, pendingCursor;

    /**
     * 创建订单超时关单调度器。
     */
    public TradeOrderScheduler(
            TradeOrderCloseCmdExe tradeOrderCloseCmdExe, TradeOrderGateway tradeOrderGateway) {
        this.tradeOrderCloseCmdExe = tradeOrderCloseCmdExe;
        this.tradeOrderGateway = tradeOrderGateway;
    }

    /**
     * 关闭已过期记录。
     */
    @XxlJob("orderCloseExpired")
    public synchronized void closeExpired() {
        LocalDateTime cutoff = tradeOrderGateway.databaseNow().minusMinutes(30);
        var reserving =
                tradeOrderGateway.findReservingCreatedBefore(cutoff, reservingCursor, BATCH);
        var pending =
                tradeOrderGateway.findPendingPaymentCreatedBefore(cutoff, pendingCursor, BATCH);
        int failures = close(reserving) + close(pending);
        reservingCursor = next(reserving);
        pendingCursor = next(pending);
        if (failures > 0) throw new IllegalStateException("超时关单异常笔数：" + failures);
    }

    /** 并发支付导致状态变化时允许跳过，调用异常仍需通知调度器。 */
    private int close(List<TradeOrder> orders) {
        int failures = 0;
        for (var order : orders) {
            try {
                tradeOrderCloseCmdExe.execute(order.orderNo());
            } catch (RuntimeException ex) {
                failures++;
                LOG.error("超时关单失败 {}", order.orderNo(), ex);
            }
        }
        return failures;
    }

    /** 各状态分别回绕，避免异常订单长期占用首批名额。 */
    private long next(List<TradeOrder> orders) {
        return orders.size() < BATCH ? 0 : orders.get(orders.size() - 1).id();
    }
}
