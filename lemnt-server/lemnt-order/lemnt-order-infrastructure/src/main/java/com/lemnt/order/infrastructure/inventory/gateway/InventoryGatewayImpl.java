package com.lemnt.order.infrastructure.inventory.gateway;

import com.lemnt.order.domain.inventory.gateway.InventoryGateway;
import com.lemnt.product.client.ProductCatalogClient;
import com.lemnt.product.client.dto.ProductSaleLineDTO;
import lombok.RequiredArgsConstructor;
import org.apache.dubbo.config.annotation.DubboReference;
import org.springframework.stereotype.Component;

import java.util.Map;

/**
 * 商城库存同步远程接口实现。
 */
@Component
@RequiredArgsConstructor
public class InventoryGatewayImpl implements InventoryGateway {
    @DubboReference(check = false, timeout = 3000, retries = 0)
    private ProductCatalogClient client;

    @Override
    public boolean reserveStock(String reservationNo, Long productId, Integer quantity) {
        return client.reserveStock(reservationNo, productId, quantity);
    }

    @Override
    public void cancelReservation(String reservationNo, Long productId, Integer quantity) {
        client.cancelReservation(reservationNo, productId, quantity);
    }

    @Override
    public void confirmSales(String orderNo, Map<Long, Integer> quantityBySku) {
        client.confirmSales(
                orderNo,
                quantityBySku.entrySet().stream()
                        .map(e -> new ProductSaleLineDTO(e.getKey(), e.getValue()))
                        .toList());
    }

    @Override
    public void returnStock(String orderNo, String afterSaleNo, Long skuId, Integer quantity) {
        client.returnStock(orderNo, afterSaleNo, skuId, quantity);
    }

    @Override
    public void reverseSales(String orderNo, String afterSaleNo, Long skuId, Integer quantity) {
        client.reverseSales(orderNo, afterSaleNo, skuId, quantity);
    }
}
