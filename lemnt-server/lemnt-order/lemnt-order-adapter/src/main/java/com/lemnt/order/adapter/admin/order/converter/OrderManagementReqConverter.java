package com.lemnt.order.adapter.admin.order.converter;

import com.lemnt.order.adapter.admin.order.req.OrderRemarkUpdateReq;
import com.lemnt.order.adapter.admin.order.req.OrderStatisticsReq;
import com.lemnt.order.application.order.cmd.OrderRemarkUpdateCmd;
import com.lemnt.order.application.order.qry.OrderStatisticsQry;

/** 订单管理请求转换。 */
public final class OrderManagementReqConverter {
    private OrderManagementReqConverter() {}

    /** 汇总与列表同口径，分页参数不参与统计。 */
    public static OrderStatisticsQry statistics(OrderStatisticsReq req) {
        return new OrderStatisticsQry(
                req.orderNo(),
                req.status(),
                req.memberId(),
                req.from(),
                req.to(),
                req.trackingNo(),
                req.deliveryType(),
                null,
                null);
    }

    /** 转换备注修改命令。 */
    public static OrderRemarkUpdateCmd remark(String no, OrderRemarkUpdateReq req) {
        return new OrderRemarkUpdateCmd(no, req.remark());
    }
}
