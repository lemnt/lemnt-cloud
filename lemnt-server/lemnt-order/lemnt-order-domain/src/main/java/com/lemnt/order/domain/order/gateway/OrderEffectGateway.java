package com.lemnt.order.domain.order.gateway;

import com.lemnt.order.domain.aftersale.model.AfterSale;
import com.lemnt.order.domain.order.model.TradeOrder;

/** 事务消息消费时按原订单和售后事实调用下游，重试沿用相同的业务编号。 */
public interface OrderEffectGateway {

    /**
     * 支付成功：核销券与活动、确认销量、发放积分与成长值。
     */
    void paid(TradeOrder order);

    /**
     * 订单关闭：释放冻结的券与活动、取消库存预占、返还已抵扣积分。
     */
    void closed(TradeOrder order);

    /**
     * 售后退款成功：按冻结事实返还资源、退回库存并冲减积分与成长值。
     *
     * @param afterSale 售后单，携带审核时冻结的数量、金额与积分结果
     * @param order 原订单
     * @param full 该订单是否已全部退完
     */
    void afterSaleCompleted(AfterSale afterSale, TradeOrder order, boolean full);
}
