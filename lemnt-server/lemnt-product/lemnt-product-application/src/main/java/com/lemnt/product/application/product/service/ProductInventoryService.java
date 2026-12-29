package com.lemnt.product.application.product.service;

import com.lemnt.product.domain.product.gateway.ProductSkuGateway;
import com.lemnt.product.domain.product.gateway.ProductSpuGateway;
import com.lemnt.product.domain.product.gateway.ProductStockReservationGateway;
import com.lemnt.product.domain.product.model.ProductStockReservation;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

/**
 * ProductInventoryService 跨表应用编排，保持原有事务和锁顺序。
 */
@Component
@RequiredArgsConstructor
public class ProductInventoryService {
    private final ProductSkuGateway productSkuGateway;
    private final ProductSpuGateway productSpuGateway;
    private final ProductStockReservationGateway stockReservationGateway;

    private String reservationKey(String value, Long productId) {
        if (value == null
                || value.isBlank()
                || value.trim().length() > 40
                || productId == null
                || productId <= 0) {
            throw new IllegalArgumentException("库存预占编号不合法");
        }
        return value.trim();
    }

    private ProductStockReservation lockReservation(String key, Long productId) {
        if (productSkuGateway.lockById(productId) == null) {
            throw new IllegalArgumentException("商品不存在");
        }
        return stockReservationGateway.lock(key, productId);
    }

    /**
     * SKU 扣减与预占登记在商品库短事务内提交，订单后续失败时按原预占号补偿。
     */
    @Transactional(rollbackFor = Exception.class, propagation = Propagation.REQUIRES_NEW)
    public boolean reserveStock(String reservationNo, Long productId, Integer quantity) {
        String key = reservationKey(reservationNo, productId);
        if (quantity == null || quantity <= 0) {
            throw new IllegalArgumentException("预占数量不合法");
        }
        var existing = lockReservation(key, productId);
        if (existing != null) {
            return reservedOrThrow(existing, quantity);
        }
        if (!productSkuGateway.reserveQuantity(productId, quantity)) {
            return false;
        }
        stockReservationGateway.insert(
                new ProductStockReservation(key, productId, quantity, "DEDUCTED"));
        return true;
    }

    private boolean reservedOrThrow(ProductStockReservation row, Integer quantity) {
        if (!quantity.equals(row.quantity())) {
            throw new IllegalStateException("预占数量不允许变化");
        }
        return "DEDUCTED".equals(row.status());
    }

    /**
     * 读取时仍按SKU及原预占行顺序加锁，避免读取已过期的库存记录。
     */
    @Transactional(rollbackFor = Exception.class)
    public ProductStockReservation reservationStatus(String reservationNo, Long skuId) {
        return lockReservation(reservationKey(reservationNo, skuId), skuId);
    }

    @Transactional(rollbackFor = Exception.class)
    public void cancelReservation(String reservationNo, Long productId, Integer quantity) {
        String key = reservationKey(reservationNo, productId);
        if (quantity == null || quantity <= 0) {
            throw new IllegalArgumentException("预占数量不合法");
        }
        var row = lockReservation(key, productId);
        if (row == null) {
            // Terminal cancellation prevents a delayed RPC from reserving after order close.
            stockReservationGateway.insert(
                    new ProductStockReservation(
                            key,
                            productId,
                            quantity,
                            ProductStockReservation.CANCELLED_BEFORE_RESERVE));
            return;
        }
        if (!quantity.equals(row.quantity())) {
            throw new IllegalStateException("取消数量与预占不符");
        }
        releaseLocked(key, productId, row);
    }

    private void releaseLocked(String key, Long productId, ProductStockReservation row) {
        if (row.terminalRelease()) {
            return;
        }
        if (!"DEDUCTED".equals(row.status())
                || Boolean.TRUE.equals(row.salesRecorded())
                || stockReservationGateway.returnedQuantity(key, productId) > 0) {
            throw new IllegalStateException("已记销量或已发生售后回补，不能按取消订单释放库存");
        }
        if (!stockReservationGateway.release(key, productId)
                || !productSkuGateway.releaseQuantity(productId, row.quantity())) {
            throw new IllegalStateException("库存释放失败");
        }
    }

    @Transactional(rollbackFor = Exception.class)
    public void releaseStock(String reservationNo, Long productId) {
        String key = reservationKey(reservationNo, productId);
        var row = lockReservation(key, productId);
        if (row == null) {
            throw new IllegalStateException("库存预占记录不存在");
        }
        releaseLocked(key, productId, row);
    }

    /**
     * 支付消费持有原预占锁后登记销量入账，调用方在同一事务更新销量。
     * 首次支付只返回尚未退回的件数，全退也必须登记入账标记。
     */
    @Transactional(rollbackFor = Exception.class, propagation = Propagation.MANDATORY)
    public int confirmSale(String reservationNo, Long productId, int quantity) {
        String key = reservationKey(reservationNo, productId);
        var row = lockReservation(key, productId);
        if (row == null || row.quantity() != quantity) {
            throw new IllegalStateException("原预占数量与支付事实不一致");
        }
        if (Boolean.TRUE.equals(row.salesRecorded())) {
            return 0;
        }
        if (!stockReservationGateway.recordSale(key, productId)) {
            throw new IllegalStateException("库存状态不允许记录销量");
        }
        int net = quantity - stockReservationGateway.returnedQuantity(key, productId);
        if (net < 0) {
            throw new IllegalStateException("累计回补数量超过原订单数量");
        }
        return net;
    }

    /**
     * 售后统一按原扣减行校验累计退款数量，已交付仅退款不增加实物库存。
     */
    @Transactional(rollbackFor = Exception.class)
    public void returnStock(
            String orderNo, String refundNo, Long productId, Integer quantity, boolean restock) {
        String status = restock ? "RETURNED" : "SALES_REVERSED";
        reservationKey(orderNo, productId);
        String key = reservationKey(refundNo, productId);
        if (quantity == null || quantity <= 0) {
            throw new IllegalArgumentException("售后回补数量不合法");
        }
        var original = lockReservation(orderNo, productId);
        if (original == null || !"DEDUCTED".equals(original.status())) {
            throw new IllegalStateException("原订单扣减记录无效，不能售后回补");
        }
        var previous = stockReservationGateway.lock(key, productId);
        if (previous != null) {
            if (!status.equals(previous.status())
                    || !orderNo.equals(previous.sourceNo())
                    || !quantity.equals(previous.quantity())) {
                throw new IllegalStateException("售后回补内容与原请求不一致");
            }
            return;
        }
        if ((long) stockReservationGateway.returnedQuantity(orderNo, productId) + quantity
                > original.quantity()) {
            throw new IllegalStateException("累计回补数量超过原订单数量");
        }
        if (restock && !productSkuGateway.releaseQuantity(productId, quantity)) {
            throw new IllegalStateException("售后库存回补失败");
        }
        // 未入账的销量由迟到的支付消息按净件数确认，不冲减其他订单的销量。
        if (Boolean.TRUE.equals(original.salesRecorded())) {
            var sku = productSkuGateway.catalogSku(productId);
            productSkuGateway.adjustSales(productId, -quantity);
            if (sku.spuId() != null) {
                productSpuGateway.adjustSales(sku.spuId(), -quantity);
            }
        }
        stockReservationGateway.insert(
                new ProductStockReservation(key, productId, quantity, status, orderNo));
    }
}
