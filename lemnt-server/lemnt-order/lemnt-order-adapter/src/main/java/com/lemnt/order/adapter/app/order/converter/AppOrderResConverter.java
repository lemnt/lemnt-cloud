package com.lemnt.order.adapter.app.order.converter;

import com.lemnt.order.adapter.app.order.res.AppOrderDetailRes;
import com.lemnt.order.adapter.app.order.res.AppOrderItemRes;
import com.lemnt.order.adapter.app.order.res.AppOrderShipmentRes;
import com.lemnt.order.adapter.app.order.res.AppOrderStatusCountRes;
import com.lemnt.order.adapter.app.order.res.AppOrderSummaryRes;
import com.lemnt.order.adapter.app.order.res.AppOrderTrackRes;
import com.lemnt.order.application.fulfillment.dto.MemberOrderDetailDTO;
import com.lemnt.order.application.fulfillment.dto.MemberOrderStatusCountDTO;
import com.lemnt.order.application.fulfillment.dto.MemberOrderSummaryDTO;
import com.lemnt.order.application.fulfillment.dto.OrderItemDTO;
import com.lemnt.order.application.fulfillment.dto.ShipmentDTO;
import com.lemnt.order.application.fulfillment.dto.ShipmentTrackDTO;

/**
 * 会员订单接口响应转换。
 */
public final class AppOrderResConverter {
    private AppOrderResConverter() {}

    /**
     * 转换订单列表项。
     */
    public static AppOrderSummaryRes summary(MemberOrderSummaryDTO value) {
        return new AppOrderSummaryRes(
                value.orderNo(),
                value.status(),
                value.totalAmount(),
                value.createTime(),
                value.commentStatus(),
                value.finishTime(),
                value.activeRefund(),
                value.partialRefund(),
                value.items().stream().map(AppOrderResConverter::item).toList());
    }

    /**
     * 转换订单详情。
     */
    public static AppOrderDetailRes detail(MemberOrderDetailDTO value) {
        return new AppOrderDetailRes(
                value.orderNo(),
                value.status(),
                value.totalAmount(),
                value.createTime(),
                value.activeRefund(),
                value.partialRefund(),
                value.items().stream().map(AppOrderResConverter::item).toList(),
                shipment(value.shipment()),
                value.commentStatus(),
                value.finishTime(),
                value.pickUpStoreName(),
                value.pickUpStorePhone(),
                value.pickUpStoreAddress(),
                value.pickUpVerifyCode(),
                value.confirmedPaymentChannel(),
                value.paymentBookedAt());
    }

    /**
     * 转换状态数量。
     */
    public static AppOrderStatusCountRes statusCount(MemberOrderStatusCountDTO value) {
        return new AppOrderStatusCountRes(
                value.total(),
                value.pendingPayment(),
                value.awaitingShipment(),
                value.awaitingPickup(),
                value.awaitingReceipt(),
                value.awaitingComment(),
                value.completed(),
                value.closed(),
                value.refunded());
    }

    /**
     * 转换物流轨迹。
     */
    public static AppOrderTrackRes track(ShipmentTrackDTO value) {
        return new AppOrderTrackRes(value.time(), value.description());
    }

    private static AppOrderShipmentRes shipment(ShipmentDTO value) {
        return value == null
                ? null
                : new AppOrderShipmentRes(
                        value.carrierCode(),
                        value.trackingNo(),
                        value.recipientName(),
                        value.phone(),
                        value.address(),
                        value.shippedAt(),
                        value.receivedAt());
    }

    private static AppOrderItemRes item(OrderItemDTO value) {
        return new AppOrderItemRes(
                value.productId(),
                value.productCode(),
                value.productName(),
                value.unitPrice(),
                value.quantity(),
                value.lineAmount(),
                value.spuId(),
                value.spuName(),
                value.specs() == null
                        ? null
                        : value.specs().stream()
                                .map(
                                        property ->
                                                new AppOrderItemRes.Spec(
                                                        property.specId(),
                                                        property.specName(),
                                                        property.specValueId(),
                                                        property.specValueName()))
                                .toList(),
                value.picUrl(),
                value.orderItemId(),
                value.commentStatus());
    }
}
