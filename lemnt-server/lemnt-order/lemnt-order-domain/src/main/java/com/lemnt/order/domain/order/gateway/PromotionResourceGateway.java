package com.lemnt.order.domain.order.gateway;

import com.lemnt.order.domain.order.model.OrderResourcePlan;

/**
 * 营销冻结与结果探测，订单只传保存的原资源标识。
 */
public interface PromotionResourceGateway {
    void lock(OrderResourcePlan plan);

    Long paidRecord(String orderNo);

    /**
     * 支付成功确认券与活动资源消耗。
     */
    void confirm(String orderNo);

    /**
     * 订单关闭释放冻结的券与活动资源。
     */
    void rollback(String orderNo);

    /**
     * 售后完成返还该商品行占用的资源，按售后编号幂等。
     */
    void refund(String orderNo, String afterSaleNo, Long skuId, int quantity, boolean full);
}
