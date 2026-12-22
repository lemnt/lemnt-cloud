package com.lemnt.order.application.event.service;

import com.lemnt.order.application.order.service.OrderPersistenceService;
import com.lemnt.order.domain.aftersale.gateway.AfterSaleGateway;
import com.lemnt.order.domain.aftersale.model.AfterSale;
import com.lemnt.order.domain.order.model.OrderEvent;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.util.HashMap;
import java.util.Objects;

/** 售后单按订单锁串行创建，同一时刻只允许一笔进行中。以原明细和成功售后重建当次全退标记。 */
@Component
@RequiredArgsConstructor
public class RefundEffectService {
    private final AfterSaleGateway sales;
    private final OrderPersistenceService orders;

    /** 原售后快照和累计数量必须同时匹配，不能用订单当前全退状态代替当次结果。 */
    @Transactional(readOnly = true)
    public OrderEvent event(AfterSale sale) {
        if (sale == null
                || !"REFUNDED".equals(sale.status())
                || !Integer.valueOf(1).equals(sale.refundRuleVersion()))
            throw new IllegalStateException("缺少已完成的冻结售后");
        var order = orders.findByOrderNo(sale.orderNo());
        if (order == null || !order.id().equals(sale.orderId()) || order.items().isEmpty())
            throw new IllegalStateException("退款订单明细缺失");
        var remaining = new HashMap<Long, Integer>();
        var skus = new HashMap<Long, Long>();
        for (var item : order.items()) {
            remaining.put(item.orderItemId(), item.quantity());
            skus.put(item.orderItemId(), item.productId());
        }
        // afterSales 按自增主键升序。只累计到目标售后，迟到的部分退款不能触发全退券。
        for (var row : sales.afterSales(order.orderNo())) {
            if (!"REFUNDED".equals(row.status())) continue;
            Long id = row.orderItemId();
            if (id == null
                    || row.skuId() == null
                    || !row.skuId().equals(skus.get(id))
                    || row.quantity() == null
                    || row.quantity() <= 0
                    || row.quantity() > remaining.get(id))
                throw new IllegalStateException("累计售后数量或原商品不一致");
            remaining.put(id, remaining.get(id) - row.quantity());
            if (sale.refundNo().equals(row.refundNo())) {
                boolean full = remaining.values().stream().allMatch(q -> q == 0);
                if (full && !"REFUNDED".equals(order.status()))
                    throw new IllegalStateException("全退订单状态不一致");
                return OrderEvent.refunded(order.orderNo(), sale.refundNo(), full);
            }
        }
        throw new IllegalStateException("售后不属于原订单");
    }

    /** 营销端重放也需核对订单号、SKU、数量及是否本次全退。 */
    @Transactional(readOnly = true)
    public boolean matches(
            String orderNo, String refundNo, Long skuId, int quantity, boolean full) {
        var sale = sales.afterSale(refundNo);
        return sale != null
                && sale.orderNo().equals(orderNo)
                && Objects.equals(sale.skuId(), skuId)
                && Objects.equals(sale.quantity(), quantity)
                && event(sale).full() == full;
    }
}
