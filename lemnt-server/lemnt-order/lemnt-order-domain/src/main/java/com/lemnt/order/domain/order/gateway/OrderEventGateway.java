package com.lemnt.order.domain.order.gateway;

import com.lemnt.order.domain.order.model.OrderEvent;

/** 在订单写事务内登记半消息，提交结果由事务同步与业务回查共同确认。 */
public interface OrderEventGateway {
    /** 发送失败必须中止当前订单事务。 */
    void send(OrderEvent event);
}
