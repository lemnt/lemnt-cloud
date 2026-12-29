package com.lemnt.order.application.fulfillment.qry;

import com.lemnt.order.domain.fulfillment.model.FulfillmentFilter;
import com.lemnt.order.domain.order.model.OrderRules;

import java.time.LocalDate;
import java.util.Set;

/** 后台订单列表与汇总共享校验和下单日期闭开区间。 */
public final class AdminOrderFilters {
    private AdminOrderFilters() {}

    public static FulfillmentFilter create(
            String orderNo,
            String status,
            Long memberId,
            LocalDate from,
            LocalDate to,
            int offset,
            int limit) {
        return create(orderNo, status, memberId, from, to, offset, limit, null);
    }

    public static FulfillmentFilter create(
            String orderNo,
            String status,
            Long memberId,
            LocalDate from,
            LocalDate to,
            int offset,
            int limit,
            String trackingNo) {
        String no = orderNo == null || orderNo.isBlank() ? null : OrderRules.text(orderNo, 40);
        String state = status == null || status.isBlank() ? null : status;
        if (state != null
                && !Set.of(
                                "RESERVING",
                                "PENDING_PAYMENT",
                                "PAID",
                                "AWAITING_SHIPMENT",
                                "AWAITING_PICKUP",
                                "AWAITING_COMMENT",
                                "FINISHED",
                                "SHIPPED",
                                "COMPLETED",
                                "REFUNDED",
                                "CLOSED")
                        .contains(state)) {
            throw new IllegalArgumentException("状态参数不合法");
        }
        if (memberId != null && memberId <= 0) {
            throw new IllegalArgumentException("会员编号不合法");
        }
        if ((from == null) != (to == null)
                || (from != null
                        && (from.isAfter(to)
                                || from.isBefore(LocalDate.of(1970, 1, 1))
                                || to.isAfter(LocalDate.of(9998, 12, 31))))) {
            throw new IllegalArgumentException("下单日期区间不合法");
        }
        return new FulfillmentFilter(
                no,
                state,
                null,
                memberId,
                offset,
                limit,
                null,
                from == null ? null : from.atStartOfDay(),
                to == null ? null : to.plusDays(1).atStartOfDay(),
                trackingNo == null || trackingNo.isBlank()
                        ? null
                        : OrderRules.text(trackingNo, 100));
    }
}
