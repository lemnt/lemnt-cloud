package com.lemnt.pay.application.dubbo;

import com.lemnt.pay.client.PaymentQueryClient;
import com.lemnt.pay.client.dto.PaymentRefundOrderTotalDTO;
import com.lemnt.pay.client.dto.PaymentRefundResultDTO;
import com.lemnt.pay.client.dto.PaymentRefundTotalDTO;
import com.lemnt.pay.client.dto.PaymentResultDTO;
import com.lemnt.pay.domain.payment.gateway.TradePaymentGateway;
import com.lemnt.pay.domain.payment.model.PaymentRecord;
import com.lemnt.pay.domain.paymentrefund.gateway.PaymentRefundGateway;

import lombok.RequiredArgsConstructor;

import org.apache.dubbo.config.annotation.DubboService;

import java.util.List;

/** 只读原支付及退款，不推算订单状态或权益完成。 */
@DubboService
@RequiredArgsConstructor
public class PaymentQueryClientImpl implements PaymentQueryClient {
    private final TradePaymentGateway payments;
    private final PaymentRefundGateway refunds;

    @Override
    public PaymentRefundTotalDTO refundTotal(String no) {
        var value = refunds.total(no);
        return new PaymentRefundTotalDTO(value.refundCount(), value.refundAmount());
    }

    @Override
    public List<PaymentRefundOrderTotalDTO> refundTotalsByOrder(
            String afterOrderNo, int limit, List<String> orderNos) {
        if (limit < 1
                || limit > 500
                || (afterOrderNo != null
                        && (afterOrderNo.isBlank() || afterOrderNo.length() > 40))) {
            throw new IllegalArgumentException("退款汇总游标或分页参数不合法");
        }
        if (orderNos != null
                && (afterOrderNo != null
                        || orderNos.isEmpty()
                        || orderNos.size() > limit
                        || orderNos.stream()
                                .anyMatch(no -> no == null || no.isBlank() || no.length() > 40))) {
            throw new IllegalArgumentException("退款汇总订单编号参数不合法");
        }
        return refunds.totalsByOrder(afterOrderNo, limit, orderNos).stream()
                .map(
                        value ->
                                new PaymentRefundOrderTotalDTO(
                                        value.orderNo(), value.refundCount(), value.refundAmount()))
                .toList();
    }

    /** 主单明确选定的唯一成功支付才允许订单确认。 */
    @Override
    public boolean confirmed(String orderNo, String paymentNo) {
        var master = payments.findPaymentOrder(orderNo);
        return master != null
                && "SUCCESS".equals(master.status())
                && paymentNo != null
                && paymentNo.equals(master.paidPaymentNo());
    }

    @Override
    public List<PaymentResultDTO> findByOrderNo(String no) {
        return payments.findByOrderNo(no).stream().map(this::from).toList();
    }

    @Override
    public PaymentResultDTO find(String no) {
        return from(payments.findByPaymentNo(no));
    }

    @Override
    public PaymentRefundResultDTO refundByAfterSale(String no) {
        var result = refunds.findByAfterSaleNo(no);
        return result == null
                ? null
                : new PaymentRefundResultDTO(
                        result.refundNo(),
                        result.afterSaleNo(),
                        result.paymentNo(),
                        result.orderNo(),
                        result.channel(),
                        result.amount(),
                        result.status(),
                        result.channelRefundNo());
    }

    private PaymentResultDTO from(PaymentRecord value) {
        return value == null
                ? null
                : new PaymentResultDTO(
                        value.paymentNo(),
                        value.orderNo(),
                        value.channel(),
                        value.channelTradeNo(),
                        value.amount(),
                        value.status(),
                        value.memberId(),
                        value.bookedAt());
    }

    @Override
    public boolean closedUnpaid(String orderNo) {
        var master = payments.findPaymentOrder(orderNo);
        return master != null && "CLOSED".equals(master.status()) && master.paidPaymentNo() == null;
    }
}
