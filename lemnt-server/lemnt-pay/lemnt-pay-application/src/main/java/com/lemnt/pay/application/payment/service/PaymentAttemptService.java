package com.lemnt.pay.application.payment.service;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.pay.domain.channel.gateway.PayChannelConfigGateway;
import com.lemnt.pay.domain.channel.gateway.PaymentChannelCloseGateway;
import com.lemnt.pay.domain.channel.gateway.PaymentChannelGateway;
import com.lemnt.pay.domain.channel.model.PayChannelConfig;
import com.lemnt.pay.domain.channel.model.PaymentChannel;
import com.lemnt.pay.domain.order.model.OrderPaymentSnapshot;
import com.lemnt.pay.domain.payment.gateway.TradePaymentGateway;
import com.lemnt.pay.domain.payment.model.PaymentPrepay;
import com.lemnt.pay.domain.payment.model.PaymentRecord;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/** 在同一尝试行锁下串行微信预支付和渠道关单。 */
@Component
@RequiredArgsConstructor
public class PaymentAttemptService {
    private final TradePaymentGateway payments;
    private final PaymentChannelGateway channels;
    private final PaymentChannelCloseGateway closeChannel;
    private final PayChannelConfigGateway configurations;

    /** 获取原尝试的预支付参数，到期后等待渠道关单再重试。 */
    @Transactional(rollbackFor = Exception.class, isolation = Isolation.READ_COMMITTED)
    public PaymentPrepay prepay(PaymentRecord candidate, PayChannelConfig config, String openId) {
        var current = payments.lockForConfirmation(candidate.orderNo(), candidate.paymentNo());
        var order = payments.findPaymentOrder(candidate.orderNo());
        if (order == null
                || !"WAITING".equals(order.status())
                || current == null
                || !"WAITING".equals(current.status())
                || expired(current)) {
            throw new ServiceException("支付尝试已结束或过期，请稍后刷新支付状态", 400);
        }
        var latest = configurations.lock(config.id());
        if (latest == null || !current.channel().equals(latest.code())
                || !Integer.valueOf(0).equals(latest.status())) {
            throw new ServiceException("支付渠道未启用", 400);
        }
        return channels.prepay(current, latest, openId);
    }

    /** 只关闭渠道明确确认关闭的待支付尝试。 */
    @Transactional(rollbackFor = Exception.class)
    public void closeExpired(String paymentNo) {
        var current = payments.lockByPaymentNo(paymentNo);
        if (current != null
                && "WAITING".equals(current.status())
                && expired(current)
                && closeChannel.closeUnpaid(current)) {
            payments.markClosed(paymentNo);
        }
    }

    /** 与预支付、回调共用主单锁。渠道未确认关闭时不允许提交订单的资源释放消息。 */
    @Transactional(rollbackFor = Exception.class, isolation = Isolation.READ_COMMITTED)
    public void closeForOrder(OrderPaymentSnapshot order) {
        if (order == null || order.totalAmount() == null || order.totalAmount().signum() <= 0)
            throw new IllegalStateException("待关闭订单的资金事实缺失");
        var master =
                payments.lockPaymentOrder(order.orderNo(), order.memberId(), order.totalAmount());
        if (!"WAITING".equals(master.status()) && !"CLOSED".equals(master.status()))
            throw new IllegalStateException("支付主单已收款或待对账，不能释放订单资源");
        for (var attempt : payments.findByOrderNo(order.orderNo())) {
            var current = payments.lockByPaymentNo(attempt.paymentNo());
            if ("CLOSED".equals(current.status())) continue;
            if (!"WAITING".equals(current.status())
                    || (!PaymentChannel.WALLET.name().equals(current.channel())
                            && !closeChannel.closeUnpaid(current))
                    || !payments.markClosed(current.paymentNo())) {
                throw new IllegalStateException("渠道支付尚未确认关闭，请稍后重试");
            }
        }
        payments.closePaymentOrder(order.orderNo());
    }

    private boolean expired(PaymentRecord payment) {
        return payment.expiresAtEpochSecond() != null
                && payment.expiresAtEpochSecond() <= payments.databaseEpochSecond();
    }
}
