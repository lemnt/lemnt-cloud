package com.lemnt.order.application.fulfillment.dto;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 订单详情数据传输对象。
 */
public record OrderDetailDTO(
        String orderNo,
        Long memberId,
        BigDecimal totalAmount,
        String status,
        boolean activeRefund,
        boolean partialRefund,
        Integer deliveryType,
        List<OrderItemDTO> items,
        ShipmentDTO shipment,
        Boolean commentStatus,
        LocalDateTime finishTime,
        String confirmedPaymentChannel,
        LocalDateTime paymentBookedAt)
        implements Serializable {
    /**
     * 兼容报价/历史快照，订单项和评价元数据由持久化后读取。
     */
    public OrderDetailDTO(
            String orderNo,
            Long memberId,
            BigDecimal totalAmount,
            String status,
            boolean activeRefund,
            List<OrderItemDTO> items,
            ShipmentDTO shipment) {
        this(
                orderNo,
                memberId,
                totalAmount,
                status,
                activeRefund,
                false,
                null,
                items,
                shipment,
                null,
                null,
                null,
                null);
    }
}
