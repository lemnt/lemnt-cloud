package com.lemnt.order.adapter.admin.fulfillment;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.order.adapter.admin.fulfillment.converter.FulfillmentReqConverter;
import com.lemnt.order.adapter.admin.fulfillment.converter.FulfillmentResConverter;
import com.lemnt.order.adapter.admin.fulfillment.req.ShipmentCreateReq;
import com.lemnt.order.adapter.admin.fulfillment.res.TradeShipmentShipRes;
import com.lemnt.order.application.fulfillment.executor.ShipmentCreateCmdExe;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/**
 * 订单发货与收货接口。
 */
@Tag(name = "订单发货与收货")
@RestController
@RequestMapping("/trade/admin/orders")
@RequiredArgsConstructor
public class ShipmentController {
    private final ShipmentCreateCmdExe shipmentCreateCmdExe;

    @PostMapping("/{orderNo}/shipment")
    @Operation(summary = "已支付且库存确认完成后登记发货，幂等且物流不可改写")
    @RequiresPermissions("trade:fulfillment:ship")
    public R<TradeShipmentShipRes> ship(
            @PathVariable String orderNo, @Valid @RequestBody ShipmentCreateReq req) {
        return R.ok(
                FulfillmentResConverter.shipmentToTradeShipmentShipRes(
                        shipmentCreateCmdExe.execute(
                                FulfillmentReqConverter.shipment(orderNo, req))));
    }
}
