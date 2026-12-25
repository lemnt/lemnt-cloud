package com.lemnt.order.application.order.executor;

import com.lemnt.order.application.fulfillment.qry.AdminOrderFilters;
import com.lemnt.order.application.order.dto.OrderStatisticsDTO;
import com.lemnt.order.application.order.dto.OrderWorkloadDTO;
import com.lemnt.order.application.order.qry.OrderStatisticsQry;
import com.lemnt.order.domain.fulfillment.model.FulfillmentFilter;
import com.lemnt.order.domain.order.gateway.TradeOrderGateway;
import com.lemnt.order.domain.paymentrefund.gateway.PaymentRefundGateway;
import com.lemnt.order.domain.paymentrefund.model.PaymentRefundOrderTotal;
import com.lemnt.order.domain.paymentrefund.model.PaymentRefundTotal;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashSet;

/** 订单管理统计：列表同口径的应付金额与由资金服务确认成功的退款。 */
@Component
@RequiredArgsConstructor
public class OrderStatisticsQueryExe {
    private static final int REFUND_BATCH_SIZE = 500;
    private final TradeOrderGateway orders;
    private final PaymentRefundGateway refunds;

    /** 兼容按单号查询的旧内部调用。 */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public OrderStatisticsDTO execute(String orderNo) {
        return executeFiltered(new OrderStatisticsQry(orderNo, null, null, null, null));
    }

    /**
     * 应付金额不是净收款。退款以支付服务已成功退款事实为准，与真实订单筛选取交集， 因此充值退款等非订单资金记录不会进入订单汇总。 订单库保持本地可重复读事务，不跨库
     * JOIN。小范围按订单号集合查询， 大范围按资金服务返回的订单号游标分批取交集。 资金服务独立读取，因此不承诺跨服务原子快照。
     */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public OrderStatisticsDTO executeFiltered(OrderStatisticsQry query) {
        if (query == null) {
            throw new IllegalArgumentException("订单汇总参数不合法");
        }
        var filter =
                AdminOrderFilters.create(
                        query.orderNo(),
                        query.status(),
                        query.memberId(),
                        query.from(),
                        query.to(),
                        0,
                        1,
                        query.trackingNo());
        var ordered = orders.totalFiltered(filter);
        var refunded =
                ordered.orderCount() == 0
                        ? new PaymentRefundTotal(0, BigDecimal.ZERO)
                        : filter.orderNo() != null
                                ? refunds.total(filter.orderNo())
                                : ordered.orderCount() <= REFUND_BATCH_SIZE
                                        ? selectiveRefundTotal(filter, ordered.orderCount())
                                        : matchingRefundTotal(filter);
        return new OrderStatisticsDTO(
                ordered.orderCount(),
                ordered.orderPayPrice(),
                refunded.refundCount(),
                refunded.refundAmount());
    }

    private PaymentRefundTotal selectiveRefundTotal(FulfillmentFilter filter, long orderCount) {
        var orderNos = orders.filteredOrderNos(filter, REFUND_BATCH_SIZE);
        if (orderNos.size() != orderCount) {
            throw new IllegalStateException("订单汇总范围不一致");
        }
        // 小范围只查询目标订单；资金服务按 order_no IN (...) 走成功退款索引。
        var page = refunds.totalsByOrder(null, REFUND_BATCH_SIZE, orderNos);
        long count = 0;
        BigDecimal amount = BigDecimal.ZERO;
        for (var row : page) {
            count = Math.addExact(count, row.refundCount());
            amount = amount.add(row.refundAmount());
        }
        return new PaymentRefundTotal(count, amount);
    }

    private PaymentRefundTotal matchingRefundTotal(FulfillmentFilter filter) {
        long count = 0;
        BigDecimal amount = BigDecimal.ZERO;
        String cursor = null;
        while (true) {
            var page = refunds.totalsByOrder(cursor, REFUND_BATCH_SIZE, null);
            if (page.isEmpty()) break;
            var matches =
                    new HashSet<>(
                            orders.matchingOrderNos(
                                    filter,
                                    page.stream().map(PaymentRefundOrderTotal::orderNo).toList()));
            for (var row : page) {
                if (matches.contains(row.orderNo())) {
                    count = Math.addExact(count, row.refundCount());
                    amount = amount.add(row.refundAmount());
                }
            }
            // 资金库按订单号游标扫描，不按订单列表分页；异常游标拒绝返回不完整统计。
            String next = page.get(page.size() - 1).orderNo();
            if (next == null || next.isBlank() || next.equals(cursor)) {
                throw new IllegalStateException("退款汇总游标未推进");
            }
            if (page.size() < REFUND_BATCH_SIZE) break;
            cursor = next;
        }
        return new PaymentRefundTotal(count, amount);
    }

    /** 待办按当前业务状态汇总，与订单列表筛选独立。 */
    public OrderWorkloadDTO workload() {
        var value = orders.workload();
        return new OrderWorkloadDTO(
                value.shipments(), value.pickups(), value.afterSales(), value.withdrawals());
    }
}
