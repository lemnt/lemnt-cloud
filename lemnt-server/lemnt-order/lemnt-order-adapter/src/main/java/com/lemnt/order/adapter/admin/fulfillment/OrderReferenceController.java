package com.lemnt.order.adapter.admin.fulfillment;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.order.adapter.admin.fulfillment.res.OrderReferenceRes;
import com.lemnt.order.application.fulfillment.executor.OrderReferenceQueryExe;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/trade/admin/orders/by-id")
@Tag(name = "订单履约查询")
@RequiredArgsConstructor
public class OrderReferenceController {
    private final OrderReferenceQueryExe query;

    /** 只解析真实交易订单业务号；采用与独立详情一致的列表及查询权限。 */
    @GetMapping("/{orderId}/reference")
    @Operation(summary = "按订单主键解析业务订单号")
    @RequiresPermissions({"trade:fulfillment:list", "trade:fulfillment:query"})
    public R<OrderReferenceRes> reference(@PathVariable("orderId") Long orderId) {
        if (orderId <= 0) {
            return R.fail("订单主键不合法");
        }
        String orderNo = query.execute(orderId);
        return orderNo == null
                ? R.fail("关联订单不存在")
                : R.ok(new OrderReferenceRes(orderId.toString(), orderNo));
    }
}
