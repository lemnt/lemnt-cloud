package com.lemnt.common.mq.config;

import com.lemnt.common.mq.producer.TransactionalProducer;
import org.apache.rocketmq.client.core.RocketMQClientTemplate;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.event.ContextRefreshedEvent;
import org.springframework.context.event.EventListener;

/**
 * 连接与监听容器均由 RocketMQ v5 Starter 创建和销毁。
 */
@AutoConfiguration
@ConditionalOnProperty(prefix = "rocketmq.producer", name = "endpoints")
public class CustomMqConfig {
    private final ObjectProvider<TransactionalProducer<?>> producers;

    public CustomMqConfig(ObjectProvider<TransactionalProducer<?>> producers) {
        this.producers = producers;
    }

    /**
     * Starter 注册回查器后再连接 Broker，禁止多个回查器静默覆盖默认模板。
     */
    @EventListener
    public void startTransactionChecks(ContextRefreshedEvent event) {
        var producer = producers.getIfAvailable();
        if (producer == null) {
            return;
        }
        var template = event.getApplicationContext().getBean(RocketMQClientTemplate.class);
        template.getProducerBuilder().setTopics(producer.transactionTopic());
        template.getProducer();
    }
}
