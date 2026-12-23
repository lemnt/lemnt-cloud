package com.lemnt.common.log.service;

import com.lemnt.common.log.event.OperLogEvent;

/**
 * 操作日志发送出口，由引入消息组件的实现提供，未引入时为空。
 *
 * @author wangxx
 */
public interface OperLogSender {

    /**
     * 发送操作日志事件
     *
     * @param event 操作日志事件
     */
    void send(OperLogEvent event);
}
