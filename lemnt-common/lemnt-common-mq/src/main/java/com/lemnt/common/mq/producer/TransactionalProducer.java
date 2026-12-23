package com.lemnt.common.mq.producer;

import com.lemnt.common.core.utils.JsonUtils;

import org.apache.rocketmq.client.apis.message.MessageView;
import org.apache.rocketmq.client.apis.producer.TransactionResolution;
import org.apache.rocketmq.client.core.RocketMQTransactionChecker;
import org.apache.rocketmq.client.support.RocketMQHeaders;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import lombok.extern.slf4j.Slf4j;

import java.nio.charset.StandardCharsets;

/**
 * 半消息跟随本地事务提交，二次确认失败时由 Broker 按原业务事实回查。
 */
@Slf4j
public abstract class TransactionalProducer<T> extends BaseProducer<T>
        implements RocketMQTransactionChecker {
    private final String topic;
    private final Class<T> type;

    /**
     * 同一个模板只关联一个事务主题和回查处理器。
     */
    protected TransactionalProducer(String topic, Class<T> type) {
        this.topic = topic;
        this.type = type;
    }

    /**
     * 由应用启动阶段预取事务主题，确保重启后未发送新消息也能接收回查。
     */
    public final String transactionTopic() {
        return topic;
    }

    /**
     * 业务事务提交前写半消息，发送异常向上抛出，未知结果等待回查。
     */
    protected final void sendTransactional(T event, String tag, String key) {
        if (!TransactionSynchronizationManager.isActualTransactionActive()
                || !TransactionSynchronizationManager.isSynchronizationActive()) {
            throw new IllegalStateException("事务消息必须在业务事务内发送");
        }
        var message =
                MessageBuilder.withPayload(JsonUtils.toJsonStr(event))
                        .setHeader(RocketMQHeaders.KEYS, key)
                        .build();
        var tx = template.sendTransactionMessage(topic + ":" + tag, message).getTransaction();
        TransactionSynchronizationManager.registerSynchronization(
                new TransactionSynchronization() {
                    @Override
                    public void afterCompletion(int status) {
                        try {
                            if (status == STATUS_COMMITTED) {
                                tx.commit();
                            } else if (status == STATUS_ROLLED_BACK) {
                                tx.rollback();
                            }
                        } catch (Exception ex) {
                            log.warn("事务消息二次确认失败，等待回查 topic={}, key={}", topic, key, ex);
                        }
                    }
                });
    }

    /**
     * 无法读取业务事实时保留半消息，避免把数据库异常误判为回滚。
     */
    @Override
    public final TransactionResolution check(MessageView message) {
        try {
            var event =
                    JsonUtils.toBean(
                            StandardCharsets.UTF_8.decode(message.getBody()).toString(), type);
            return committed(event) ? TransactionResolution.COMMIT : TransactionResolution.ROLLBACK;
        } catch (RuntimeException ex) {
            log.warn("事务消息回查失败 {}", message.getMessageId(), ex);
            return TransactionResolution.UNKNOWN;
        }
    }

    /**
     * 按原业务记录判断事务是否已提交。
     */
    protected abstract boolean committed(T event);
}
