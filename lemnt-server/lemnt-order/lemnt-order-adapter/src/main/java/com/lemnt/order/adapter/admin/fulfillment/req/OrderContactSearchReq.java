package com.lemnt.order.adapter.admin.fulfillment.req;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** 仅有详情权限的运营人员可按原订单收件快照精确检索。 */
public record OrderContactSearchReq(
        @NotNull @Valid OrderPageReq filter,
        @Schema(description = "完整收件人姓名，与电话按 AND 匹配") @Size(max = 100) String receiverName,
        @Schema(description = "完整收件电话，不支持模糊匹配") @Size(max = 32) String receiverMobile) {
    public void requireContact() {
        if ((receiverName == null || receiverName.isBlank())
                && (receiverMobile == null || receiverMobile.isBlank())) {
            throw new IllegalArgumentException("请输入完整收件人或联系电话");
        }
    }
}
