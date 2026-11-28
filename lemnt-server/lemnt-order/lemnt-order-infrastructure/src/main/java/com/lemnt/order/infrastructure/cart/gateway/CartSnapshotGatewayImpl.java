package com.lemnt.order.infrastructure.cart.gateway;

import com.lemnt.common.core.utils.JsonUtils;
import com.lemnt.order.domain.cart.gateway.CartGateway;
import com.lemnt.order.domain.cart.gateway.CartSnapshotGateway;
import com.lemnt.order.domain.cart.model.CartLine;
import com.lemnt.order.domain.cart.model.CartReference;
import com.lemnt.order.domain.event.gateway.MessageInboxGateway;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.util.List;

/**
 * 购物车归订单域后本地直连 {@link CartGateway}，不再经促销服务 RPC。
 *
 * <p>消费仍与幂等凭证同事务：凭证写入失败或业务异常时不留下成功标记；凭证已存在时直接跳过，
 * 保证同一订单号重复回调不会重复按版本删除购物车行。
 */
@Component
@RequiredArgsConstructor
public class CartSnapshotGatewayImpl implements CartSnapshotGateway {

    /**
     * 消费凭证命名空间，沿用迁移前取值以保证幂等键语义不变。
     */
    private static final String CONSUMER = "promotion.cart.consume.v1";

    private static final String EVENT_TYPE = "CART_CONSUME";

    private final CartGateway cartGateway;

    private final MessageInboxGateway inbox;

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
        if (!inbox.begin(CONSUMER, orderNo, EVENT_TYPE, orderNo, JsonUtils.toJsonStr(references))) {
            return;
        }

        for (CartReference reference : references) {
            cartGateway.consume(memberId, reference);
        }
    }
}
