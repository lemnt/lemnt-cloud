package com.lemnt.common.log.listener.producer;

import com.lemnt.common.log.event.OperLogEvent;
import com.lemnt.common.mq.constant.MQConstants;
import com.lemnt.common.mq.producer.BaseProducer;

import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.stereotype.Component;

/**
 * 操作日志消息
 *
 * @author wangxx
 **/
@Component
@ConditionalOnClass(BaseProducer.class)
public class OperLogProducer extends BaseProducer<OperLogEvent> {

    /**
     * 消息发送
     *
     * @param event
     */
    public void send(OperLogEvent event) {
        sendSync(MQConstants.Topic.OPER_LOG_EVENT, event);
    }
}
