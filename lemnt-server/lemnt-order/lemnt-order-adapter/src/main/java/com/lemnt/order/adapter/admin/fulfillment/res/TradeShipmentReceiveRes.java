package com.lemnt.order.adapter.admin.fulfillment.res;

import com.lemnt.common.sensitive.utils.DesensitizedUtil;
import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 发货响应。
 */
@Schema(description = "订单履约ShipmentRes")
public record TradeShipmentReceiveRes(
        @Schema(description = "订单编号") String orderNo,
        @Schema(description = "幂等请求编号") String requestNo,
        @Schema(description = "承运商编码") String carrierCode,
        @Schema(description = "运单编号") String trackingNo,
        @Schema(description = "收件人姓名") String recipientName,
        @Schema(description = "收件联系电话") String phone,
        @Schema(description = "收件详细地址") String address,
        @Schema(description = "发货时间，数据库时间") LocalDateTime shippedAt,
        @Schema(description = "收货时间，未收货为空") LocalDateTime receivedAt)
        implements Serializable {
    /** 管理端仅输出脱敏信息，原始履约和结算资料保留在业务层。 */
    public TradeShipmentReceiveRes {
        recipientName = DesensitizedUtil.person(recipientName);
        phone = DesensitizedUtil.contact(phone);
        address = DesensitizedUtil.hidden(address);
    }
}
