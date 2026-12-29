package com.lemnt.product.domain.product.gateway;

import com.lemnt.product.domain.product.model.ProductStockReservation;

/**
 * ProductStockReservation 表领域存储接口。
 */
public interface ProductStockReservationGateway {
    /**
     * 原订单同 SKU 已退款回补数量。
     */
    int returnedQuantity(String orderNo, Long productId);

    /** SKU锁下统计仍待释放的预占件数，调整库存时保留回补空间。 */
    long activeQuantity(Long productId);

    /**
     * 待支付的扣减记录阻止删除 SKU，销量入账或释放后保留历史记录。
     */
    boolean hasActive(Long productId);

    /**
     * 锁定已存在的预占记录。
     */
    ProductStockReservation lock(String key, Long productId);

    /**
     * 保存预占或终止标记。
     */
    void insert(ProductStockReservation value);

    /**
     * 释放预占状态。
     */
    boolean release(String key, Long productId);

    /** 记录销量已入账，须与销量更新同事务。 */
    boolean recordSale(String key, Long productId);
}
