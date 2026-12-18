package com.lemnt.order.infrastructure.order.gateway;

import com.lemnt.common.core.utils.JsonUtils;
import com.lemnt.order.domain.order.gateway.OrderEventGateway;
import com.lemnt.order.domain.order.gateway.OrderEventHandler;
import com.lemnt.order.domain.order.model.OrderEvent;

import org.apache.rocketmq.client.apis.ClientConfiguration;
import org.apache.rocketmq.client.apis.ClientException;
import org.apache.rocketmq.client.apis.ClientServiceProvider;
import org.apache.rocketmq.client.apis.consumer.ConsumeResult;
import org.apache.rocketmq.client.apis.consumer.FilterExpression;
import org.apache.rocketmq.client.apis.consumer.PushConsumer;
import org.apache.rocketmq.client.apis.message.MessageView;
import org.apache.rocketmq.client.apis.producer.Producer;
import org.apache.rocketmq.client.apis.producer.TransactionResolution;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import lombok.extern.slf4j.Slf4j;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/** RocketMQ 事务消息随数据库提交确认，进程中断时由 Broker 通过原订单和售后事实回查。 */
@Slf4j
@Component
public class OrderEventGatewayImpl
        implements OrderEventGateway, SmartInitializingSingleton, DisposableBean {
    private final ClientServiceProvider provider = ClientServiceProvider.loadService();
    private final ObjectProvider<OrderEventHandler> handlers;
    private final String topic;
    private final String group;
    private final ClientConfiguration config;
    private Producer producer;
    private PushConsumer consumer;

    /** 同一环境内共享消费组，避免广播导致每个实例重复处理。 */
    public OrderEventGatewayImpl(
            ObjectProvider<OrderEventHandler> handlers,
            @Value("${lemnt.trade.mq.endpoints}") String endpoints,
            @Value("${lemnt.trade.mq.topic}") String topic,
            @Value("${lemnt.trade.mq.group}") String group) {
        this.handlers = handlers;
        this.topic = topic;
        this.group = group;
        this.config = ClientConfiguration.newBuilder().setEndpoints(endpoints).build();
    }

    /** 所有业务 Bean 就绪后才接收消息，配置不可用时阻止应用带病启动。 */
    @Override
    public void afterSingletonsInstantiated() {
        try {
            producer =
                    provider.newProducerBuilder()
                            .setClientConfiguration(config)
                            .setTopics(topic)
                            .setTransactionChecker(this::check)
                            .build();
            consumer =
                    provider.newPushConsumerBuilder()
                            .setClientConfiguration(config)
                            .setConsumerGroup(group)
                            .setSubscriptionExpressions(Map.of(topic, FilterExpression.SUB_ALL))
                            .setMessageListener(this::consume)
                            .build();
        } catch (ClientException ex) {
            throw new IllegalStateException("订单事务消息客户端启动失败", ex);
        }
    }

    /** 半消息写入失败向外抛出，事务完成回调失败交给 Broker 回查，未知结果绝不主动回滚。 */
    @Override
    public void send(OrderEvent event) {
        if (!TransactionSynchronizationManager.isActualTransactionActive()
                || !TransactionSynchronizationManager.isSynchronizationActive()) {
            throw new IllegalStateException("订单事件必须在业务事务内发送");
        }
        var message =
                provider.newMessageBuilder()
                        .setTopic(topic)
                        .setTag(event.type().name())
                        .setKeys(event.refundNo() == null ? event.orderNo() : event.refundNo())
                        .setBody(JsonUtils.toJsonStr(event).getBytes(StandardCharsets.UTF_8))
                        .build();
        try {
            var tx = producer.beginTransaction();
            producer.send(message, tx);
            TransactionSynchronizationManager.registerSynchronization(
                    new TransactionSynchronization() {
                        @Override
                        public void afterCompletion(int status) {
                            try {
                                if (status == STATUS_COMMITTED) tx.commit();
                                else if (status == STATUS_ROLLED_BACK) tx.rollback();
                            } catch (Exception ex) {
                                log.warn("订单事务消息二次确认失败，等待回查 {}", event, ex);
                            }
                        }
                    });
        } catch (ClientException ex) {
            throw new IllegalStateException("订单事务消息预发送失败", ex);
        }
    }

    /** 数据库异常或锁等待超时保留半消息，禁止将暂时不可读判成未提交。 */
    private TransactionResolution check(MessageView message) {
        try {
            return handlers.getObject().committed(decode(message))
                    ? TransactionResolution.COMMIT
                    : TransactionResolution.ROLLBACK;
        } catch (RuntimeException ex) {
            log.warn("订单事务消息回查失败 {}", message.getMessageId(), ex);
            return TransactionResolution.UNKNOWN;
        }
    }

    /** 下游操作全部完成后才确认，异常触发重投与死信处理。 */
    private ConsumeResult consume(MessageView message) {
        try {
            handlers.getObject().handle(decode(message));
            return ConsumeResult.SUCCESS;
        } catch (RuntimeException ex) {
            log.error("订单权益消费失败 id={}, keys={}", message.getMessageId(), message.getKeys(), ex);
            return ConsumeResult.FAILURE;
        }
    }

    /** 消息只包含业务标识，不传输支付凭据或个人信息。 */
    private OrderEvent decode(MessageView message) {
        return JsonUtils.toBean(
                StandardCharsets.UTF_8.decode(message.getBody()).toString(), OrderEvent.class);
    }

    /** 先停止接收任务，再释放生产者连接。 */
    @Override
    public void destroy() throws IOException {
        try {
            if (consumer != null) consumer.close();
        } finally {
            if (producer != null) producer.close();
        }
    }
}
