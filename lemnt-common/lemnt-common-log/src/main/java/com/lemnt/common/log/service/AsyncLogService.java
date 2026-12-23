package com.lemnt.common.log.service;

import com.lemnt.common.log.event.OperLogEvent;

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

    private final ObjectProvider<OperLogSender> operLogSender;

    /**
     * 保存系统日志记录，未引入消息组件时跳过发送
     */
    @Async
    public void saveSysLog(OperLogEvent event) {
        OperLogSender sender = operLogSender.getIfAvailable();
        if (sender == null) {
            return;
        }
        sender.send(event);
    }
}
