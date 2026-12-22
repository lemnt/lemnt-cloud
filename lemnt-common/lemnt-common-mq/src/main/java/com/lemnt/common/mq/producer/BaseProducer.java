package com.lemnt.common.mq.producer;

import com.lemnt.common.core.utils.JsonUtils;

import org.apache.rocketmq.client.apis.producer.SendReceipt;
import org.apache.rocketmq.client.core.RocketMQClientTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.CompletableFuture;

/**
 * 普通、延迟、顺序及事务消息统一使用 v5 Starter 的 gRPC 模板。
 */
@Component
public class BaseProducer<T> {
    @Autowired protected RocketMQClientTemplate template;

    /**
     * 同步发送单条消息。
     */
    public void sendSync(String topic, T payload) {
        template.syncSendNormalMessage(topic, JsonUtils.toJsonStr(payload));
    }

    /**
     * 以单个 JSON 数组同步发送。
     */
    public void sendListSync(String topic, List<T> payloadList) {
        template.syncSendNormalMessage(topic, JsonUtils.toJsonStr(payloadList));
    }

    /**
     * 异步结果由调用方确认或处理异常。
     */
    public CompletableFuture<SendReceipt> sendAsync(String topic, T payload) {
        return template.asyncSendNormalMessage(topic, JsonUtils.toJsonStr(payload), null);
    }

    /**
     * 相对延迟以毫秒计，需使用延时主题。
     */
    public void sendSyncDelay(String topic, T payload, long delayTime) {
        template.syncSendDelayMessage(
                topic, JsonUtils.toJsonStr(payload), Duration.ofMillis(delayTime));
    }

    /**
     * 异步发送一个 JSON 数组，返回 Broker 确认结果。
     */
    public CompletableFuture<SendReceipt> sendListAsync(String topic, List<T> payloadList) {
        return template.asyncSendNormalMessage(topic, JsonUtils.toJsonStr(payloadList), null);
    }

    /**
     * FIFO 主题内同一业务键保持顺序。
     */
    public void sendOrderly(String topic, T payload, String hashKey) {
        template.syncSendFifoMessage(topic, JsonUtils.toJsonStr(payload), hashKey);
    }

    /**
     * 数组整体按同一业务键顺序投递。
     */
    public void sendListOrderly(String topic, List<T> payloadList, String hashKey) {
        template.syncSendFifoMessage(topic, JsonUtils.toJsonStr(payloadList), hashKey);
    }

    /**
     * 按 Starter 的 topic:tag 规则设置过滤标签。
     */
    public void sendWithTag(String topic, String tag, T payload) {
        template.syncSendNormalMessage(topic + ":" + tag, JsonUtils.toJsonStr(payload));
    }

    /**
     * 为整组消息设置相同的过滤标签。
     */
    public void sendListWithTag(String topic, String tag, List<T> payloadList) {
        template.syncSendNormalMessage(topic + ":" + tag, JsonUtils.toJsonStr(payloadList));
    }
}
