package com.lemnt.order.infrastructure.cart.gateway;

import com.lemnt.order.domain.cart.gateway.CartGateway;
import com.lemnt.order.domain.cart.gateway.CartSnapshotGateway;
import com.lemnt.order.domain.cart.model.CartLine;
import com.lemnt.order.domain.cart.model.CartReference;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.util.List;

/**
 * 购物车归订单域后本地直连 {@link CartGateway}，不再经促销服务 RPC。
 *
 * <p>消费按 {@code (memberId, cartId, cartVersion)} 删除购物车行：同一订单号重复提交时，
 * 后一次删除命中零行且不报错，被改版本的行也不会被误删，因此业务表本身即幂等保证。
 */
@Component
@RequiredArgsConstructor
public class CartSnapshotGatewayImpl implements CartSnapshotGateway {

    private final CartGateway cartGateway;

    @Override
    public List<CartLine> cart(Long memberId) {
        return cartGateway.cart(memberId);
    }

    /**
     * 精确按购物车行版本消费，避免跨结算复用同一版本。
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public void consume(String orderNo, Long memberId, List<CartReference> references) {
        if (orderNo == null || orderNo.isBlank() || memberId == null || references == null) {
            throw new IllegalArgumentException("购物车消费引用不合法");
        }
        for (CartReference reference : references) {
            cartGateway.consume(memberId, reference);
        }
    }
}
