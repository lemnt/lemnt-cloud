package com.lemnt.order.infrastructure.order.gateway;

import com.lemnt.common.mq.constant.MQConstants;
import com.lemnt.common.mq.producer.TransactionalProducer;
import com.lemnt.order.domain.order.gateway.OrderEventGateway;
import com.lemnt.order.domain.order.gateway.OrderEventHandler;
import com.lemnt.order.domain.order.model.OrderEvent;
import org.apache.rocketmq.client.annotation.RocketMQTransactionListener;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;

/** 订单事件仅传递业务标识，由订单和售后持久化结果决定半消息是否提交。 */
@RocketMQTransactionListener
public class OrderEventGatewayImpl extends TransactionalProducer<OrderEvent>
        implements OrderEventGateway {
    private final ObjectProvider<OrderEventHandler> handlers;

    /** 延迟获取处理器，避免与订单业务服务形成构造依赖环。 */
    public OrderEventGatewayImpl(
            ObjectProvider<OrderEventHandler> handlers,
            @Value(MQConstants.Topic.ORDER_EFFECTS) String topic) {
        super(topic, OrderEvent.class);
        this.handlers = handlers;
    }

    /** 回查只依据原订单和售后状态。 */
    @Override
    protected boolean committed(OrderEvent event) {
        return handlers.getObject().committed(event);
    }

    /** 退款按售后号区分同一订单的多次退款，其他事件使用订单号。 */
    @Override
    public void send(OrderEvent event) {
        sendTransactional(
                event,
                event.type().name(),
                event.refundNo() == null ? event.orderNo() : event.refundNo());
    }
}
