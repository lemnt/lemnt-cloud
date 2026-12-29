package com.lemnt.order.infrastructure.fulfillment.gateway;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.lemnt.common.domain.model.PageResult;
import com.lemnt.order.domain.fulfillment.gateway.ShipmentGateway;
import com.lemnt.order.domain.fulfillment.model.Shipment;
import com.lemnt.order.domain.fulfillment.model.ShipmentFilter;
import com.lemnt.order.infrastructure.fulfillment.converter.FulfillmentConverter;
import com.lemnt.order.infrastructure.order.dataobject.TradeOrderDO;
import com.lemnt.order.infrastructure.order.mapper.TradeOrderMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 订单物流持久化。
 */
@Component
@RequiredArgsConstructor
public class ShipmentGatewayImpl implements ShipmentGateway {
    private final TradeOrderMapper orders;

    @Override
    public PageResult<Shipment> page(ShipmentFilter filter) {
        var query =
                Wrappers.lambdaQuery(TradeOrderDO.class)
                        .isNotNull(TradeOrderDO::getShippedAt)
                        .eq(filter.orderNo() != null, TradeOrderDO::getOrderNo, filter.orderNo())
                        .eq(
                                filter.carrierCode() != null,
                                TradeOrderDO::getCarrierCode,
                                filter.carrierCode())
                        .eq(
                                filter.trackingNo() != null,
                                TradeOrderDO::getTrackingNo,
                                filter.trackingNo())
                        .isNull("SHIPPED".equals(filter.status()), TradeOrderDO::getReceiveTime)
                        .isNotNull("RECEIVED".equals(filter.status()), TradeOrderDO::getReceiveTime)
                        .orderByDesc(TradeOrderDO::getShippedAt)
                        .orderByDesc(TradeOrderDO::getOrderNo);
        var page =
                orders.selectPage(new Page<>(filter.pageNum(), filter.pageSize()), query);
        return PageResult.of(
                page.getRecords().stream().map(FulfillmentConverter::shipment).toList(),
                page.getTotal());
    }

    @Override
    public Shipment shipment(String no) {
        return FulfillmentConverter.shipment(
                orders.selectOne(
                        Wrappers.lambdaQuery(TradeOrderDO.class)
                                .eq(TradeOrderDO::getOrderNo, no)
                                .isNotNull(TradeOrderDO::getShippedAt)));
    }

    /** 一单一运单，物流快照与发货状态同时写入。 */
    @Override
    public void saveShipment(Shipment value) {
        var update = Wrappers.lambdaUpdate(TradeOrderDO.class)
                .eq(TradeOrderDO::getOrderNo, value.orderNo())
                .eq(TradeOrderDO::getStatus, "PAID")
                .and(q -> q.isNull(TradeOrderDO::getDeliveryType).or().eq(TradeOrderDO::getDeliveryType, 1))
                .isNull(TradeOrderDO::getShippedAt)
                .set(TradeOrderDO::getShipmentRequestNo, value.requestNo())
                .set(TradeOrderDO::getCarrierCode, value.carrierCode())
                .set(TradeOrderDO::getTrackingNo, value.trackingNo())
                .set(TradeOrderDO::getReceiverName, value.recipientName())
                .set(TradeOrderDO::getReceiverMobile, value.phone())
                .set(TradeOrderDO::getReceiverDetailAddress, value.address())
                .set(TradeOrderDO::getShippedAt, value.shippedAt())
                .set(TradeOrderDO::getUpdateTime, value.shippedAt())
                .set(TradeOrderDO::getStatus, "SHIPPED");
        if (orders.update(null, update) != 1) {
            throw new IllegalStateException("订单状态冲突");
        }
    }

    @Override
    public List<String> shippedBefore(LocalDateTime cutoff, int limit) {
        return orders
                .selectList(
                        Wrappers.<TradeOrderDO>lambdaQuery()
                                .isNull(TradeOrderDO::getReceiveTime)
                                .le(TradeOrderDO::getShippedAt, cutoff)
                                .orderByAsc(TradeOrderDO::getShippedAt)
                                .last("LIMIT " + Math.max(limit, 1)))
                .stream()
                .map(TradeOrderDO::getOrderNo)
                .toList();
    }
}
