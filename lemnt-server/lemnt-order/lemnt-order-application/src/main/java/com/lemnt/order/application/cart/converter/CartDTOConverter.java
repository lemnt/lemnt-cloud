package com.lemnt.order.application.cart.converter;

import com.lemnt.order.application.cart.dto.CartItemDTO;
import com.lemnt.order.domain.cart.model.CartLine;
import com.lemnt.order.domain.product.model.ProductSnapshot;

/**
 * 按业务域转换接口与应用数据。
 */
public final class CartDTOConverter {
    private CartDTOConverter() {}

    /**
     * 购物车。
     */
    public static CartItemDTO cart(CartLine value, ProductSnapshot product) {
        return new CartItemDTO(
                value.id(),
                value.productId(),
                value.quantity(),
                value.selected(),
                value.version(),
                product == null ? null : product.name(),
                product == null ? null : product.productCode(),
                product == null ? null : product.price(),
                product == null ? null : product.stock(),
                product != null,
                product == null ? null : product.spuId(),
                product == null ? null : product.spuName(),
                specLabel(product),
                product == null ? null : product.picUrl());
    }

    private static String specLabel(ProductSnapshot product) {
        if (product == null || product.specs() == null || product.specs().isEmpty()) return null;
        return product.specs().stream()
                .filter(spec -> spec.specName() != null && spec.specValueName() != null)
                .map(spec -> spec.specName() + "：" + spec.specValueName())
                .collect(java.util.stream.Collectors.joining(" / "));
    }
}
