package com.lemnt.common.mq.consumer;

import com.lemnt.common.core.utils.JsonUtils;

import org.apache.rocketmq.client.apis.consumer.ConsumeResult;
import org.apache.rocketmq.client.apis.message.MessageView;
import org.apache.rocketmq.client.core.RocketMQListener;
import org.springframework.core.ResolvableType;

import lombok.extern.slf4j.Slf4j;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Objects;

/** 业务监听器声明主题和消费组，公共组件处理 JSON 和 Broker 确认。 */
@Slf4j
public abstract class BaseConsumer<T> implements RocketMQListener {
    protected final Class<T> elementClass;

    /** 沿业务继承链解析事件类型，兼容表格导入导出消费者的泛型基类。 */
    @SuppressWarnings("unchecked")
    protected BaseConsumer() {
        elementClass =
                (Class<T>)
                        Objects.requireNonNull(
                                ResolvableType.forClass(getClass())
                                        .as(BaseConsumer.class)
                                        .resolveGeneric(0),
                                "未声明 MQ 消息类型");
    }

    /** 下游操作全部完成后才确认，异常触发重投与死信处理。 */
    @Override
    public final ConsumeResult consume(MessageView message) {
        try {
            onMessage(StandardCharsets.UTF_8.decode(message.getBody()).toString());
            return ConsumeResult.SUCCESS;
        } catch (RuntimeException ex) {
            log.error(
                    "MQ 消息消费失败 topic={}, id={}, attempt={}",
                    message.getTopic(),
                    message.getMessageId(),
                    message.getDeliveryAttempt(),
                    ex);
            return ConsumeResult.FAILURE;
        }
    }

    /** 统一反序列化入口，业务异常必须传回监听容器，不能确认失败消息。 */
    public final void onMessage(String message) {
        if (message.stripLeading().startsWith("[")) {
            handleList(JsonUtils.toList(message, elementClass));
        } else {
            handle(JsonUtils.toBean(message, elementClass));
        }
    }

    /**
     * 处理消息
     */
    protected abstract void handle(T message);

    /**
     * 处理批量消息
     */
    protected void handleList(List<T> messages) {
        messages.forEach(this::handle);
    }
}
