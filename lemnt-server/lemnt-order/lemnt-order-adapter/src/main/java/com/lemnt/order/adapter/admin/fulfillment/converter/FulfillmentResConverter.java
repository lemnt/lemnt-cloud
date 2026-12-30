package com.lemnt.order.adapter.admin.fulfillment.converter;

import com.lemnt.order.adapter.admin.fulfillment.res.OrderDetailRes;
import com.lemnt.order.adapter.admin.fulfillment.res.OrderItemRes;
import com.lemnt.order.adapter.admin.fulfillment.res.OrderSummaryRes;
import com.lemnt.order.adapter.admin.fulfillment.res.ShipmentRes;
import com.lemnt.order.adapter.admin.fulfillment.res.TradeShipmentReceiveRes;
import com.lemnt.order.adapter.admin.fulfillment.res.TradeShipmentShipRes;
import com.lemnt.order.application.fulfillment.dto.OrderDetailDTO;
import com.lemnt.order.application.fulfillment.dto.OrderSummaryDTO;
import com.lemnt.order.application.fulfillment.dto.ShipmentDTO;

/**
 * 履约响应转换器。
 */
public final class FulfillmentResConverter {
    private FulfillmentResConverter() {}

    /**
     * 发货。
     */
    public static ShipmentRes shipment(ShipmentDTO v) {
        return v == null
                ? null
                : new ShipmentRes(
                        v.orderNo(),
                        v.requestNo(),
                        v.carrierCode(),
                        v.trackingNo(),
                        v.recipientName(),
                        v.phone(),
                        v.address(),
                        v.shippedAt(),
                        v.receivedAt());
    }

    /** 展示状态只用于运营筛选和展示，写操作仍使用订单主状态。 */
    private static String displayStatus(String status, Integer deliveryType, Boolean commented) {
        return switch (status) {
            case "PAID" -> Integer.valueOf(2).equals(deliveryType) ? "AWAITING_PICKUP" : "AWAITING_SHIPMENT";
            case "COMPLETED" -> Boolean.TRUE.equals(commented) ? "FINISHED" : "AWAITING_COMMENT";
            default -> status;
        };
    }

    /**
     * 汇总。
     */
    public static OrderSummaryRes summary(OrderSummaryDTO v) {
        return v == null
                ? null
                : new OrderSummaryRes(
                        v.orderNo(),
                        v.memberId(),
                        v.totalAmount(),
                        v.status(),
                        displayStatus(v.status(), v.deliveryType(), v.commentStatus()),
                        v.createTime(),
                        v.activeRefund(),
                        v.partialRefund(),
                        v.commentStatus(),
                        v.deliveryType(),
                        v.carrierCode(),
                        v.trackingNo(),
                        v.shippedAt(),
                        v.receivedAt());
    }

    /**
     * 详情。
     */
    public static OrderDetailRes detail(OrderDetailDTO v) {
        return v == null
                ? null
                : new OrderDetailRes(
                        v.orderNo(),
                        v.memberId(),
                        v.totalAmount(),
                        v.status(),
                        displayStatus(v.status(), v.deliveryType(), v.commentStatus()),
                        v.activeRefund(),
                        v.partialRefund(),
                        v.deliveryType(),
                        v.items().stream()
                                .map(
                                        item ->
                                                new OrderItemRes(
                                                        item.productId(),
                                                        item.productCode(),
                                                        item.productName(),
                                                        item.unitPrice(),
                                                        item.quantity(),
                                                        item.lineAmount(),
                                                        item.spuId(),
                                                        item.spuName(),
                                                        item.specs() == null
                                                                ? null
                                                                : item.specs().stream()
                                                                        .map(
                                                                                snapshotProperty ->
                                                                                        new OrderItemRes
                                                                                                .Spec(
                                                                                                snapshotProperty
                                                                                                        .specId(),
                                                                                                snapshotProperty
                                                                                                        .specName(),
                                                                                                snapshotProperty
                                                                                                        .specValueId(),
                                                                                                snapshotProperty
                                                                                                        .specValueName()))
                                                                        .toList(),
                                                        item.picUrl(),
                                                        item.orderItemId(),
                                                        item.commentStatus()))
                                .toList(),
                        shipment(v.shipment()),
                        v.commentStatus(),
                        v.finishTime(),
                        v.confirmedPaymentChannel(),
                        v.paymentBookedAt());
    }

    /**
     * 发货。
     */
    public static TradeShipmentShipRes shipmentToTradeShipmentShipRes(ShipmentDTO v) {
        return v == null
                ? null
                : new TradeShipmentShipRes(
                        v.orderNo(),
                        v.requestNo(),
                        v.carrierCode(),
                        v.trackingNo(),
                        v.recipientName(),
                        v.phone(),
                        v.address(),
                        v.shippedAt(),
                        v.receivedAt());
    }

    /**
     * 发货。
     */
    public static TradeShipmentReceiveRes shipmentToTradeShipmentReceiveRes(ShipmentDTO v) {
        return v == null
                ? null
                : new TradeShipmentReceiveRes(
                        v.orderNo(),
                        v.requestNo(),
                        v.carrierCode(),
                        v.trackingNo(),
                        v.recipientName(),
                        v.phone(),
                        v.address(),
                        v.shippedAt(),
                        v.receivedAt());
    }
}
