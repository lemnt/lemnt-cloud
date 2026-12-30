package com.lemnt.order.application.order.executor;

import com.lemnt.order.application.fulfillment.qry.AdminOrderFilters;
import com.lemnt.order.application.order.dto.OrderStatisticsDTO;
import com.lemnt.order.application.order.dto.OrderWorkloadDTO;
import com.lemnt.order.application.order.qry.OrderStatisticsQry;
import com.lemnt.order.domain.order.gateway.TradeOrderGateway;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/** 按订单列表筛选条件统计应付金额。 */
@Component
@RequiredArgsConstructor
public class OrderStatisticsQueryExe {
    private final TradeOrderGateway orders;

    /** 兼容按单号查询的旧内部调用。 */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public OrderStatisticsDTO execute(String orderNo) {
        return executeFiltered(new OrderStatisticsQry(orderNo, null, null, null, null));
    }

    /** 只读订单库，金额包含尚未支付的订单。 */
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
                        query.trackingNo(),
                        query.deliveryType(),
                        query.receiverName(),
                        query.receiverMobile());
        var ordered = orders.totalFiltered(filter);
        return new OrderStatisticsDTO(ordered.orderCount(), ordered.orderPayPrice());
    }

    /** 待办按当前业务状态汇总，与订单列表筛选独立。 */
    public OrderWorkloadDTO workload() {
        var value = orders.workload();
        return new OrderWorkloadDTO(
                value.shipments(), value.pickups(), value.afterSales(), value.withdrawals());
    }
}
