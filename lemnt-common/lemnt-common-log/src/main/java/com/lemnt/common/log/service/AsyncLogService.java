package com.lemnt.common.log.service;

import com.lemnt.common.log.event.OperLogEvent;
import com.lemnt.common.log.listener.producer.OperLogProducer;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * 异步调用日志服务
 *
 * @author wangxx
 */
@Component
@RequiredArgsConstructor
public class AsyncLogService {

    private final ObjectProvider<OperLogProducer> operLogProducer;

    /**
     * 保存系统日志记录，未引入消息组件时跳过发送
     */
    @Async
    public void saveSysLog(OperLogEvent event) {
        OperLogProducer producer = operLogProducer.getIfAvailable();
        if (producer == null) {
            return;
        }
        producer.send(event);
    }
}
