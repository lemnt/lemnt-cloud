package com.lemnt.order.adapter.mq.order;

import com.lemnt.common.mq.constant.MQConstants;
import com.lemnt.common.mq.consumer.BaseConsumer;
import com.lemnt.order.domain.order.gateway.OrderEventHandler;
import com.lemnt.order.domain.order.model.OrderEvent;
import org.apache.rocketmq.client.annotation.RocketMQMessageListener;
import org.springframework.stereotype.Component;

/** 订单权益事件按环境独立消费，业务幂等由订单及售后单据保证。 */
@Component
@RocketMQMessageListener(
        endpoints = "${rocketmq.producer.endpoints}",
        topic = MQConstants.Topic.ORDER_EFFECTS,
        consumerGroup = MQConstants.Group.ORDER_EFFECTS)
public class OrderEventConsumer extends BaseConsumer<OrderEvent> {
    private final OrderEventHandler handler;

    /** 同组实例分摊订单事件，避免广播重复执行。 */
    public OrderEventConsumer(OrderEventHandler handler) {
        this.handler = handler;
    }

    /** 下游权益未完成时抛出异常，由公共组件触发重投。 */
    @Override
    protected void handle(OrderEvent event) {
        handler.handle(event);
    }
}
