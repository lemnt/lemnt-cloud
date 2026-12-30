package com.lemnt.order.adapter.admin.order;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.common.security.utils.SecurityUtils;
import com.lemnt.order.adapter.admin.fulfillment.req.OrderContactSearchReq;
import com.lemnt.order.adapter.admin.order.converter.OrderManagementReqConverter;
import com.lemnt.order.adapter.admin.order.converter.OrderManagementResConverter;
import com.lemnt.order.adapter.admin.order.req.OrderAdjustAddressReq;
import com.lemnt.order.adapter.admin.order.req.OrderAdjustPriceReq;
import com.lemnt.order.adapter.admin.order.req.OrderRemarkUpdateReq;
import com.lemnt.order.adapter.admin.order.req.OrderStatisticsReq;
import com.lemnt.order.adapter.admin.order.res.OrderRemarkRes;
import com.lemnt.order.adapter.admin.order.res.OrderStatisticsRes;
import com.lemnt.order.adapter.admin.order.res.OrderWorkloadRes;
import com.lemnt.order.application.order.cmd.OrderAdjustAddressCmd;
import com.lemnt.order.application.order.cmd.OrderAdjustPriceCmd;
import com.lemnt.order.application.order.executor.*;
import com.lemnt.order.application.order.qry.OrderStatisticsQry;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.*;

/** 订单后台统计与备注管理。 */
@Tag(name = "订单管理")
@RestController
@RequestMapping("/trade/admin/orders")
@RequiredArgsConstructor
public class OrderManagementController {
    private final OrderStatisticsQueryExe statistics;
    private final OrderRemarkDetailQueryExe remark;
    private final OrderRemarkUpdateCmdExe updateRemark;
    private final OrderAdjustPriceCmdExe adjustPrice;
    private final OrderAdjustAddressCmdExe adjustAddress;

    /** 仅统计订单数量和应付金额。 */
    @GetMapping("/summary")
    @Operation(summary = "订单管理统计")
    @RequiresPermissions("trade:order:summary")
    public R<OrderStatisticsRes> statistics(@Valid @ModelAttribute OrderStatisticsReq req) {
        return R.ok(
                OrderManagementResConverter.statistics(
                        statistics.executeFiltered(OrderManagementReqConverter.statistics(req))));
    }

    @PostMapping("/contact-search/summary")
    @Operation(summary = "按收件快照汇总订单，不返回联系人或电话")
    @RequiresPermissions({
        "trade:fulfillment:list",
        "trade:fulfillment:query",
        "trade:order:summary"
    })
    public R<OrderStatisticsRes> contactStatistics(@Valid @RequestBody OrderContactSearchReq req) {
        req.requireContact();
        var f = req.filter();
        var query =
                new OrderStatisticsQry(
                        f.orderNo(),
                        f.status(),
                        f.memberId(),
                        f.from(),
                        f.to(),
                        f.trackingNo(),
                        f.deliveryType(),
                        req.receiverName(),
                        req.receiverMobile());
        return R.ok(OrderManagementResConverter.statistics(statistics.executeFiltered(query)));
    }

    /** 返回四项实时待办，要求各数据来源的列表权限。 */
    @GetMapping("/workload")
    @Operation(summary = "查询交易待办数量")
    @RequiresPermissions({
        "trade:fulfillment:list",
        "trade:after-sale:list",
        "trade:brokerage:list"
    })
    public R<OrderWorkloadRes> workload() {
        var value = statistics.workload();
        return R.ok(
                new OrderWorkloadRes(
                        value.shipments(),
                        value.pickups(),
                        value.afterSales(),
                        value.withdrawals()));
    }

    /** 查询后台备注。 */
    @GetMapping("/{orderNo}/remark")
    @Operation(summary = "订单备注查询")
    @RequiresPermissions("trade:order:query")
    public R<OrderRemarkRes> remark(@PathVariable String orderNo) {
        var result = remark.execute(orderNo);
        return result == null ? R.fail("订单不存在") : R.ok(OrderManagementResConverter.remark(result));
    }

    /** 只修改备注，不改写报价或支付金额。 */
    @PutMapping("/{orderNo}/remark")
    @Operation(summary = "修改订单备注")
    @RequiresPermissions("trade:order:remark")
    public R<Boolean> remark(
            @PathVariable String orderNo, @Valid @RequestBody OrderRemarkUpdateReq req) {
        return R.ok(updateRemark.execute(OrderManagementReqConverter.remark(orderNo, req)));
    }

    /** 待支付订单调价，金额重分摊到商品行并写操作日志。 */
    @PostMapping("/{orderNo}/price-adjustment")
    @Operation(summary = "订单调价")
    @RequiresPermissions("trade:order:update")
    public R<Boolean> adjustPrice(
            @PathVariable String orderNo, @Valid @RequestBody OrderAdjustPriceReq req) {
        adjustPrice.execute(
                new OrderAdjustPriceCmd(orderNo, req.totalAmount(), SecurityUtils.getUserId()));
        return R.ok(true);
    }

    /** 未发货快递单改址，写入收件快照与操作日志。 */
    @PutMapping("/{orderNo}/address")
    @Operation(summary = "订单改址")
    @RequiresPermissions("trade:order:update")
    public R<Boolean> adjustAddress(
            @PathVariable String orderNo, @Valid @RequestBody OrderAdjustAddressReq req) {
        adjustAddress.execute(
                new OrderAdjustAddressCmd(
                        orderNo,
                        req.receiverName(),
                        req.receiverMobile(),
                        req.receiverAreaId(),
                        req.receiverDetailAddress(),
                        SecurityUtils.getUserId()));
        return R.ok(true);
    }
}
