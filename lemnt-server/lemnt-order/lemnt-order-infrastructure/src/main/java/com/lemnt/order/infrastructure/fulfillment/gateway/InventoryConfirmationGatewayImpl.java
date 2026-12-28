package com.lemnt.order.infrastructure.fulfillment.gateway;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.lemnt.order.domain.fulfillment.gateway.InventoryConfirmationGateway;
import com.lemnt.order.infrastructure.order.dataobject.TradeOrderDO;
import com.lemnt.order.infrastructure.order.mapper.TradeOrderMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * 订单库存确认持久化。
 */
@Component
@RequiredArgsConstructor
public class InventoryConfirmationGatewayImpl implements InventoryConfirmationGateway {
    private final TradeOrderMapper orders;

    @Override
    /**
     * 库存已确认。
     */
    public boolean inventoryConfirmed(String no) {
        return orders.selectCount(
                        Wrappers.lambdaQuery(TradeOrderDO.class)
                                .eq(TradeOrderDO::getOrderNo, no)
                                .isNotNull(TradeOrderDO::getInventoryConfirmedAt))
                > 0;
    }

    /** 重试保留首次确认时间。 */
    @Override
    public void confirmInventory(String no, LocalDateTime time) {
        int changed = orders.update(
                null,
                Wrappers.lambdaUpdate(TradeOrderDO.class)
                        .eq(TradeOrderDO::getOrderNo, no)
                        .isNull(TradeOrderDO::getInventoryConfirmedAt)
                        .set(TradeOrderDO::getInventoryConfirmedAt, time));
        if (changed == 0 && !inventoryConfirmed(no)) {
            throw new IllegalStateException("库存确认订单不存在");
        }
    }
}
