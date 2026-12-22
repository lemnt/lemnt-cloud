package com.lemnt.promotion.domain.order.gateway;

import com.lemnt.promotion.domain.order.model.PromotionOrderResources;

/**
 * 不访问订单库，只查询原冻结资源。
 */
public interface PromotionOrderGateway {
    PromotionOrderResources resources(String orderNo);

    /** 校验已完成售后与冻结明细、累计数量及全退标记一致。 */
    boolean matchesRefund(String orderNo, String refundNo, Long skuId, int quantity, boolean full);
}
