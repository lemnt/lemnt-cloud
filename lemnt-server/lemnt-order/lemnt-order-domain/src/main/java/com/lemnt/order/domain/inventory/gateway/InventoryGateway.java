package com.lemnt.order.domain.inventory.gateway;

import java.util.Map;

/**
 * 商品目录领域网关。
 */
public interface InventoryGateway {

    /**
     * 预留库存。
     */
    boolean reserveStock(String reservationNo, Long productId, Integer quantity);

    /**
     * 释放未支付订单的库存预占。
     */
    void cancelReservation(String reservationNo, Long productId, Integer quantity);

    /**
     * 支付成功确认销量：SKU 与所属 SPU 同步累加，重复调用不重复计数。
     */
    void confirmSales(String orderNo, Map<Long, Integer> quantityBySku);

    /**
     * 售后完成按行退回库存。
     */
    void returnStock(String orderNo, String afterSaleNo, Long skuId, Integer quantity);

    /** 已交付仅退款，只冲减销量，不回补可售库存。 */
    void reverseSales(String orderNo, String afterSaleNo, Long skuId, Integer quantity);
}
