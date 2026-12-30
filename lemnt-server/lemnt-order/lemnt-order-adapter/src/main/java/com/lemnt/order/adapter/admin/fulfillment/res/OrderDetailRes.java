package com.lemnt.order.adapter.admin.fulfillment.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 订单详情响应。
 */
@Schema(description = "订单履约OrderDetailRes")
public record OrderDetailRes(
        @Schema(description = "订单编号") String orderNo,
        @Schema(description = "会员ID") Long memberId,
        @Schema(description = "应付金额，人民币元") BigDecimal totalAmount,
        @Schema(
                        description =
                                "订单状态：RESERVING/PENDING_PAYMENT/PAID/SHIPPED/COMPLETED/CLOSED/REFUNDED")
                String status,
        @Schema(description = "履约展示状态") String displayStatus,
        @Schema(description = "是否有待处理退款申请") boolean activeRefund,
        boolean partialRefund,
        @Schema(description = "配送方式，1 快递、2 门店自提，历史未记录为空") Integer deliveryType,
        @Schema(description = "订单商品明细") List<OrderItemRes> items,
        @Schema(description = "物流记录，包含收件人信息，仅详情权限可见") ShipmentRes shipment,
        @Schema(description = "是否全部完成评价，历史未知为空") Boolean commentStatus,
        @Schema(description = "全部评价确认完成时间，可空") LocalDateTime finishTime,
        @Schema(description = "经支付主单确认的实付渠道，零元或旧单未记录为空") String confirmedPaymentChannel,
        @Schema(description = "支付库首次记账成功时间，非渠道清算时间；未记录为空") LocalDateTime paymentBookedAt)
        implements Serializable {
    /**
     * 兼容报价/历史快照，订单项和评价元数据由持久化后读取。
     */
    public OrderDetailRes(
            String orderNo,
            Long memberId,
            BigDecimal totalAmount,
            String status,
            boolean activeRefund,
            List<OrderItemRes> items,
            ShipmentRes shipment) {
        this(
                orderNo,
                memberId,
                totalAmount,
                status,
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
