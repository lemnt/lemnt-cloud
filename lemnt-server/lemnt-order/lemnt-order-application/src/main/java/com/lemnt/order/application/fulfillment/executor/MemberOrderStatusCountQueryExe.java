package com.lemnt.order.application.fulfillment.executor;

import com.lemnt.order.application.fulfillment.dto.MemberOrderStatusCountDTO;
import com.lemnt.order.domain.order.gateway.TradeOrderGateway;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * 会员订单状态数量统计，区分待评价与已完成。
 */
@Component
@RequiredArgsConstructor
public class MemberOrderStatusCountQueryExe {
    private final TradeOrderGateway orders;

    /**
     * 一次分组查询后按订单中心分组归并。
     */
    public MemberOrderStatusCountDTO execute(Long memberId) {
        if (memberId == null) {
            throw new IllegalArgumentException("会员身份缺失");
        }
        long total = 0;
        long pendingPayment = 0;
        long awaitingShipment = 0;
        long awaitingPickup = 0;
        long awaitingReceipt = 0;
        long awaitingComment = 0;
        long completed = 0;
        long closed = 0;
        long refunded = 0;
        for (var count : orders.memberStatusCounts(memberId)) {
            total += count.count();
            switch (count.status()) {
                case "PENDING_PAYMENT" -> pendingPayment += count.count();
                case "AWAITING_SHIPMENT" -> awaitingShipment += count.count();
                case "AWAITING_PICKUP" -> awaitingPickup += count.count();
                case "SHIPPED" -> awaitingReceipt += count.count();
                case "AWAITING_COMMENT" -> awaitingComment += count.count();
                case "FINISHED" -> completed += count.count();
                case "CLOSED" -> closed += count.count();
                case "REFUNDED" -> refunded += count.count();
                default -> {
                    // 创建中、因售后暂停履约的订单只计入全部。
                }
            }
        }
        return new MemberOrderStatusCountDTO(
                total,
                pendingPayment,
                awaitingShipment,
                awaitingReceipt,
                awaitingComment,
                completed,
                closed,
                refunded,
                awaitingPickup);
    }
}
