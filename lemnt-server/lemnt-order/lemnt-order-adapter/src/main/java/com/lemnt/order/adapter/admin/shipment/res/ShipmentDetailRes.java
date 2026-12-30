package com.lemnt.order.adapter.admin.shipment.res;

import com.lemnt.common.sensitive.utils.DesensitizedUtil;
import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 物流单详情。
 */
@Schema(description = "物流单详情")
public record ShipmentDetailRes(
        @Schema(description = "订单编号") String orderNo,
        @Schema(description = "承运商编码") String carrierCode,
        @Schema(description = "运单编号") String trackingNo,
        @Schema(description = "发货时间") LocalDateTime shippedAt,
        @Schema(description = "收货时间，未收货为空") LocalDateTime receivedAt,
        @Schema(description = "收件人姓名") String recipientName,
        @Schema(description = "收件人电话") String phone,
        @Schema(description = "收件地址") String address)
        implements Serializable {
    /** 管理端仅输出脱敏信息，原始履约和结算资料保留在业务层。 */
    public ShipmentDetailRes {
        recipientName = DesensitizedUtil.person(recipientName);
        phone = DesensitizedUtil.contact(phone);
        address = DesensitizedUtil.hidden(address);
    }
}
