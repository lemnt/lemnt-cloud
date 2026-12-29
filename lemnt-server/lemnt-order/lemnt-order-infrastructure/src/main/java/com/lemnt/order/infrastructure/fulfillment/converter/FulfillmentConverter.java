package com.lemnt.order.infrastructure.fulfillment.converter;

import com.lemnt.order.domain.fulfillment.model.OrderSummary;
import com.lemnt.order.domain.fulfillment.model.Shipment;
import com.lemnt.order.infrastructure.fulfillment.dataobject.OrderSummaryDO;
import com.lemnt.order.infrastructure.order.dataobject.TradeOrderDO;

/**
 * 履约转换器。
 */
public final class FulfillmentConverter {
    private FulfillmentConverter() {}

    /**
     * 发货。
     */
    public static Shipment shipment(TradeOrderDO row) {
        return row == null
                ? null
                : new Shipment(
                        row.getOrderNo(),
                        row.getShipmentRequestNo(),
                        row.getCarrierCode(),
                        row.getTrackingNo(),
                        row.getReceiverName(),
                        row.getReceiverMobile(),
                        row.getReceiverDetailAddress(),
                        row.getShippedAt(),
                        row.getReceiveTime());
    }

    /**
     * 订单汇总。
     */
    public static OrderSummary orderSummary(OrderSummaryDO row) {
        return row == null
                ? null
                : new OrderSummary(
                        row.getOrderNo(),
                        row.getMemberId(),
                        row.getTotalAmount(),
                        row.getStatus(),
                        row.getCreateTime(),
                        Boolean.TRUE.equals(row.getActiveRefund()),
                        Boolean.TRUE.equals(row.getPartialRefund()),
                        row.getCommentStatus(),
                        row.getDeliveryType(),
                        row.getCarrierCode(),
                        row.getTrackingNo(),
                        row.getShippedAt(),
                        row.getReceivedAt());
    }
}
