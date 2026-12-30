package com.lemnt.order.application.aftersale.service;

import com.lemnt.order.application.aftersale.cmd.AfterSaleCreateCmd;
import com.lemnt.order.domain.aftersale.gateway.*;
import com.lemnt.order.domain.aftersale.model.*;
import com.lemnt.order.domain.order.gateway.*;
import com.lemnt.order.domain.order.model.TradeOrder;
import com.lemnt.order.domain.payment.gateway.TradePaymentGateway;
import com.lemnt.order.domain.paymentrefund.gateway.PaymentRefundGateway;
import com.lemnt.order.domain.promotion.gateway.PromotionOrderGateway;

import lombok.RequiredArgsConstructor;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** 只处理原支付人、已付款未履约的本人拼团单。历史已有独立售后不猜剩余额度。 */
@Component
@RequiredArgsConstructor
public class FailedGroupRefundService {
    private final TradeOrderGateway orders;
    private final PromotionOrderGateway activities;
    private final AfterSaleGateway sales;
    private final AfterSaleService service;
    private final FailedGroupLineGateway lines;
    private final TradePaymentGateway payments;
    private final PaymentRefundGateway refunds;
    private final OrderBenefitsProgressGateway effects;

    // 单店部署策略不能由请求方传入，默认只创建真实待审售后。
    @Value("${lemnt.trade.failed-group.auto-refund:false}")
    private boolean autoRefund;

    public record Step(String result, String dispatchNo, String effectNo) {
        static Step of(String value) {
            return new Step(value, null, null);
        }
    }

    private static final String REASON = "拼团到期未成团，按原单申请退款";
    private static final Set<String> RELEASED = Set.of("CANCELLED", "REJECTED", "RETURN_REJECTED");

    @Transactional(isolation = Isolation.READ_COMMITTED, rollbackFor = Exception.class)
    public Step step(FailedGroupOrderProof p) {
        String no = orders.orderNoById(p.orderId());
        var order = no == null ? null : orders.lockHeader(no);
        if (order == null
                || !Objects.equals(order.id(), p.orderId())
                || !Objects.equals(order.memberId(), p.memberId())) return Step.of("REVIEW_ORDER");
        var activity = activities.findByOrderNo(no);
        if (activity != null
                && "COMBINATION".equals(activity.activityType())
                && Objects.equals(activity.activityId(), p.activityId())
                && Objects.equals(activity.memberId(), p.memberId())
                && activity.activityRecordId() == null
                && !orders.paidEffectsApplied(no)) return Step.of("WAIT_ORDER");
        if (activity == null
                || !"COMBINATION".equals(activity.activityType())
                || !Objects.equals(activity.memberId(), p.memberId())
                || !Objects.equals(activity.activityId(), p.activityId())
                || !Objects.equals(activity.activityRecordId(), p.recordId())
                || !Objects.equals(activity.skuId(), p.skuId())
                || !Objects.equals(activity.quantity(), p.quantity()))
            return Step.of("REVIEW_ORDER");
        if (!Set.of("PAID", "REFUNDED").contains(order.status())
                || !lines.neverFulfilled(p.orderId())) return Step.of("REVIEW_FULFILLED");
        if (!order.status().equals(activity.status())
                || !"COMPLETE".equals(order.pricingSnapshotStatus()))
            return Step.of("REVIEW_SNAPSHOT");
        if (!lines.frozenLinesKnown(p.orderId())) return Step.of("REVIEW_SNAPSHOT");
        if (!validPayment(order)) return Step.of("REVIEW_PAYMENT");
        if (!orders.paidEffectsApplied(no)) return Step.of("WAIT_ORDER");

        var linked = lines.links(p.recordId(), p.orderId());
        var bySale =
                linked.stream()
                        .collect(
                                Collectors.toMap(
                                        FailedGroupLineGateway.Link::afterSaleNo,
                                        Function.identity()));
        var history = sales.afterSales(no);
        for (var h : history) {
            if (!bySale.containsKey(h.refundNo()) && !RELEASED.contains(h.status()))
                return Step.of("REVIEW_EXISTING");
        }
        var quotas =
                service.items(no).stream()
                        .sorted(Comparator.comparing(v -> v.orderItemId()))
                        .toList();
        if (quotas.isEmpty()
                || quotas.stream()
                        .anyMatch(
                                v ->
                                        !Objects.equals(v.productId(), p.skuId())
                                                || v.quantity() == null
                                                || v.quantity() < 1)
                || quotas.stream().mapToLong(v -> v.quantity()).sum() != p.quantity())
            return Step.of("REVIEW_LINE");
        for (var link : linked) {
            var sale =
                    history.stream()
                            .filter(v -> v.refundNo().equals(link.afterSaleNo()))
                            .findFirst()
                            .orElse(null);
            if (sale == null
                    || !no.equals(sale.orderNo())
                    || !Objects.equals(order.id(), sale.orderId())
                    || !Objects.equals(order.memberId(), sale.memberId())
                    || !Objects.equals(sale.orderItemId(), link.orderItemId())
                    || !Objects.equals(sale.skuId(), p.skuId())
                    || !"REFUND_ONLY".equals(sale.type())
                    || !Boolean.TRUE.equals(sale.restock())
                    || !REASON.equals(sale.reason())
                    || !key(p, link.orderItemId()).equals(sale.requestNo())
                    || quotas.stream()
                            .noneMatch(
                                    v ->
                                            Objects.equals(v.orderItemId(), link.orderItemId())
                                                    && Objects.equals(
                                                            v.quantity(), sale.quantity())))
                return Step.of("REVIEW_LINE");
            if (RELEASED.contains(sale.status())) return Step.of("REVIEW_DECISION");
            if ("REFUNDED".equals(sale.status())) {
                if (sale.amount().signum() > 0
                        && (!cashComplete(sale, order)
                                || !Objects.equals(
                                        sale.paymentNo(), orders.confirmedPaymentNo(no))))
                    return Step.of("REVIEW_PAYMENT");
                if (!effects.refunded(sale)) return new Step("WAIT_EFFECTS", null, sale.refundNo());
                continue;
            }
            if (!"PAID".equals(order.status())) return Step.of("REVIEW_ORDER");
            if ("REQUESTED".equals(sale.status())) {
                if (!autoRefund) return Step.of("WAIT_APPROVAL");
                service.agree(sale.refundNo());
            } else if ("REFUNDING".equals(sale.status())) {
                var cash =
                        sale.amount().signum() == 0
                                ? null
                                : refunds.findByAfterSaleNo(sale.refundNo());
                return Step.of(
                        cash != null && "FAILED".equals(cash.status())
                                ? "REVIEW_PAYMENT"
                                : "WAIT_FUNDS");
            } else if (!"WAIT_REFUND".equals(sale.status())) return Step.of("REVIEW_DECISION");
            if (!autoRefund) return Step.of("WAIT_FUNDS");
            if (link.dispatched()) return Step.of("REVIEW_DISPATCH");
            if (lines.dispatchOnce(p.recordId(), link.orderItemId()) != 1)
                throw new IllegalStateException("投递状态已变化");
            return new Step("WAIT_FUNDS", sale.refundNo(), null);
        }
        if (linked.size() == quotas.size()) {
            return Step.of(
                    "REFUNDED".equals(order.status())
                                    && quotas.stream()
                                            .allMatch(
                                                    q ->
                                                            Objects.equals(
                                                                    q.quantity(),
                                                                    q.refundedQuantity()))
                            ? "DONE"
                            : "REVIEW_LINE");
        }
        if (!"PAID".equals(order.status())) return Step.of("REVIEW_EXISTING");
        // 串行：同一订单最多一笔活动售后。未完成的前一行不会被跳过。
        for (var q : quotas) {
            if (linked.stream().anyMatch(v -> Objects.equals(v.orderItemId(), q.orderItemId())))
                continue;
            if (!Objects.equals(q.quantity(), q.refundableQuantity())
                    || !Objects.equals(q.refundedQuantity(), 0)) return Step.of("REVIEW_LINE");
            var request = key(p, q.orderItemId());
            // 即使调用者伪用了相同 requestNo，也不把其售后纳入自动审核。
            if (sales.findRequest(no, request) != null) return Step.of("REVIEW_EXISTING");
            var sale =
                    service.create(
                            new AfterSaleCreateCmd(
                                    no,
                                    request,
                                    q.orderItemId(),
                                    q.quantity(),
                                    "REFUND_ONLY",
                                    REASON));
            if (lines.bind(p.recordId(), p.orderId(), q.orderItemId(), sale.refundNo()) != 1)
                throw new IllegalStateException("售后来源未保存");
            return Step.of(autoRefund ? "NEXT_LINE" : "WAIT_APPROVAL");
        }
        return Step.of("REVIEW_LINE");
    }

    private static String key(FailedGroupOrderProof p, long item) {
        return "FG:" + p.recordId() + ":" + item;
    }

    private boolean validPayment(TradeOrder order) {
        if (order.totalAmount() == null || order.totalAmount().signum() < 0) return false;
        var no = orders.confirmedPaymentNo(order.orderNo());
        if (order.totalAmount().signum() == 0)
            return no == null
                    && payments.findByOrderNo(order.orderNo()).stream()
                            .noneMatch(v -> "SUCCESS".equals(v.status()));
        if (no == null
                || order.confirmedPaymentChannel() == null
                || order.paymentBookedAt() == null) return false;
        var matches =
                payments.findByOrderNo(order.orderNo()).stream()
                        .filter(v -> "SUCCESS".equals(v.status()))
                        .toList();
        if (matches.size() != 1) return false;
        var paid = matches.get(0);
        return no.equals(paid.paymentNo())
                && order.orderNo().equals(paid.orderNo())
                && order.memberId().equals(paid.memberId())
                && order.confirmedPaymentChannel().equals(paid.channel())
                && paid.amount() != null
                && paid.amount().compareTo(order.totalAmount()) == 0
                && paid.channelTradeNo() != null
                && !paid.channelTradeNo().isBlank()
                && payments.confirmed(order.orderNo(), no);
    }

    private boolean cashComplete(AfterSale s, TradeOrder order) {
        var r = refunds.findByAfterSaleNo(s.refundNo());
        return r != null
                && "SUCCESS".equals(r.status())
                && s.refundNo().equals(r.afterSaleNo())
                && s.orderNo().equals(r.orderNo())
                && Objects.equals(order.confirmedPaymentChannel(), r.channel())
                && Objects.equals(s.paymentNo(), r.paymentNo())
                && r.amount() != null
                && s.amount().compareTo(r.amount()) == 0
                && r.channelRefundNo() != null
                && !r.channelRefundNo().isBlank();
    }
}
