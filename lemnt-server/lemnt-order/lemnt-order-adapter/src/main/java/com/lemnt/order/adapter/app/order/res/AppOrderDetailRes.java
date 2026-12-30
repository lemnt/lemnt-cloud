package com.lemnt.order.adapter.app.order.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 会员订单详情。
 */
@Schema(description = "会员订单详情")
public record AppOrderDetailRes(
        @Schema(description = "订单编号") String orderNo,
        @Schema(description = "订单状态") String status,
        @Schema(description = "应付金额，元") BigDecimal totalAmount,
        @Schema(description = "下单时间") LocalDateTime createTime,
        @Schema(description = "是否有处理中售后") boolean activeRefund,
        boolean partialRefund,
        @Schema(description = "商品明细") List<AppOrderItemRes> items,
        @Schema(description = "物流信息") AppOrderShipmentRes shipment,
        @Schema(description = "是否全部评价") Boolean commentStatus,
        @Schema(description = "全部评价完成时间") LocalDateTime finishTime,
        @Schema(description = "自提门店名称") String pickUpStoreName,
        @Schema(description = "自提门店电话") String pickUpStorePhone,
        @Schema(description = "自提门店地址") String pickUpStoreAddress,
        @Schema(description = "自提核销码") String pickUpVerifyCode,
        @Schema(description = "已核验的实付渠道，历史或零元单可为空") String confirmedPaymentChannel,
        @Schema(description = "支付库成功记账时间，未记录为空") LocalDateTime paymentBookedAt)
        implements Serializable {
    public AppOrderDetailRes {
        items = items == null ? List.of() : List.copyOf(items);
    }
}
