package com.lemnt.order.adapter.admin.fulfillment;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.order.adapter.admin.fulfillment.converter.FulfillmentReqConverter;
import com.lemnt.order.adapter.admin.fulfillment.converter.FulfillmentResConverter;
import com.lemnt.order.adapter.admin.fulfillment.req.OrderContactSearchReq;
import com.lemnt.order.adapter.admin.fulfillment.req.OrderPageReq;
import com.lemnt.order.adapter.admin.fulfillment.res.AdminOrderStatusCountsRes;
import com.lemnt.order.adapter.admin.fulfillment.res.OrderDetailRes;
import com.lemnt.order.adapter.admin.fulfillment.res.OrderSummaryRes;
import com.lemnt.order.adapter.admin.promotion.converter.OrderPromotionResConverter;
import com.lemnt.order.adapter.admin.promotion.res.OrderPromotionDetailRes;
import com.lemnt.order.application.fulfillment.executor.OrderDetailQueryExe;
import com.lemnt.order.application.fulfillment.executor.OrderPageQueryExe;
import com.lemnt.order.application.fulfillment.qry.OrderPageQry;
import com.lemnt.order.application.promotion.executor.OrderPromotionDetailQueryExe;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

/** 订单履约查询接口。 */
@Tag(name = "订单履约查询")
@RestController
@RequestMapping("/trade/admin/orders")
public class FulfillmentOrderController {
    private final OrderPageQueryExe orderPageQueryExe;
    private final OrderDetailQueryExe orderDetailQueryExe;

    @GetMapping
    @Operation(summary = "分页查询订单，不含收件人信息")
    @RequiresPermissions("trade:fulfillment:list")
    public R<OrderSummaryRes> page(@Valid @ModelAttribute OrderPageReq req) {
        return pageResult(FulfillmentReqConverter.orders(req));
    }

    @PostMapping("/contact-search")
    @Operation(summary = "按收件快照精确查单：只读，不回显联系人")
    @RequiresPermissions({"trade:fulfillment:list", "trade:fulfillment:query"})
    public R<OrderSummaryRes> contactPage(@Valid @RequestBody OrderContactSearchReq req) {
        req.requireContact();
        return pageResult(
                FulfillmentReqConverter.orders(
                        req.filter(), req.receiverName(), req.receiverMobile()));
    }

    private R<OrderSummaryRes> pageResult(OrderPageQry query) {
        var page = orderPageQueryExe.execute(query);
        return R.page(
                page.records().stream().map(FulfillmentResConverter::summary).toList(),
                page.total());
    }

    @GetMapping("/status-counts")
    @Operation(summary = "订单状态分组计数（忽略选中状态，保留其它列表筛选）")
    @RequiresPermissions("trade:fulfillment:list")
    public R<AdminOrderStatusCountsRes> statusCounts(@Valid @ModelAttribute OrderPageReq req) {
        return countsResult(FulfillmentReqConverter.orders(req));
    }

    @PostMapping("/contact-search/status-counts")
    @Operation(summary = "收件快照条件的状态分组")
    @RequiresPermissions({"trade:fulfillment:list", "trade:fulfillment:query"})
    public R<AdminOrderStatusCountsRes> contactCounts(
            @Valid @RequestBody OrderContactSearchReq req) {
        req.requireContact();
        return countsResult(
                FulfillmentReqConverter.orders(
                        req.filter(), req.receiverName(), req.receiverMobile()));
    }

    private R<AdminOrderStatusCountsRes> countsResult(OrderPageQry query) {
        var value = orderPageQueryExe.statusCounts(query);
        return R.ok(new AdminOrderStatusCountsRes(value.total(), value.counts()));
    }

    @GetMapping("/{orderNo}")
    @Operation(summary = "订单详情，含收件人信息")
    @RequiresPermissions("trade:fulfillment:query")
    public R<OrderDetailRes> detail(@PathVariable String orderNo) {
        var value = orderDetailQueryExe.execute(orderNo);
        return value == null ? R.fail("订单不存在") : R.ok(FulfillmentResConverter.detail(value));
    }

    private final OrderPromotionDetailQueryExe promotionQuery;

    /** 查询冻结优惠及权益，不回查当前促销规则。 */
    @GetMapping("/{orderNo}/promotions")
    @Operation(summary = "订单优惠快照")
    @RequiresPermissions("trade:fulfillment:query")
    public R<OrderPromotionDetailRes> promotions(@PathVariable String orderNo) {
        return R.ok(OrderPromotionResConverter.toRes(promotionQuery.execute(orderNo)));
    }

    /** 生产使用完整查询协作者，存量测试构造仅服务原有路由。 */
    @Autowired
    public FulfillmentOrderController(
            OrderPageQueryExe orderPageQueryExe,
            OrderDetailQueryExe orderDetailQueryExe,
            OrderPromotionDetailQueryExe promotionQuery) {
        this.orderPageQueryExe = orderPageQueryExe;
        this.orderDetailQueryExe = orderDetailQueryExe;
        this.promotionQuery = promotionQuery;
    }

    public FulfillmentOrderController(
            OrderPageQueryExe orderPageQueryExe, OrderDetailQueryExe orderDetailQueryExe) {
        this(orderPageQueryExe, orderDetailQueryExe, null);
    }
}
