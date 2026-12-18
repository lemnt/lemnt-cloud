package com.lemnt.system.adapter.mq.log;

import com.lemnt.common.log.event.OperLogEvent;
import com.lemnt.common.mq.constant.MQConstants;
import com.lemnt.common.mq.consumer.BaseConsumer;
import com.lemnt.system.application.log.cmd.OperLogAddCmd;
import com.lemnt.system.application.log.executor.OperLogAddCmdExe;
import org.apache.rocketmq.client.annotation.RocketMQMessageListener;
import org.springframework.stereotype.Component;

/**
 * 接收操作审计事件，通过应用层执行器写入操作日志。
 */
@Component
@RocketMQMessageListener(
        endpoints = "${rocketmq.producer.endpoints}",
        topic = MQConstants.Topic.OPER_LOG_EVENT,
        consumerGroup = MQConstants.Group.SYSTEM_OPER_LOG_EVENT)
public class OperLogConsumer extends BaseConsumer<OperLogEvent> {

    private final OperLogAddCmdExe operLogAddCmdExe;

    /** 审计日志沿用原主题和消费组，避免切换客户端时重置消费进度。 */
    public OperLogConsumer(OperLogAddCmdExe operLogAddCmdExe) {
        this.operLogAddCmdExe = operLogAddCmdExe;
    }

    /** 保留事件发生时间，写入失败由 RocketMQ 重投。 */
    @Override
    protected void handle(OperLogEvent event) {
        if (event == null) {
            throw new IllegalArgumentException("操作审计事件不能为空");
        }
        OperLogAddCmd cmd =
                new OperLogAddCmd(
                        event.getTitle(),
                        event.getBusinessType(),
                        event.getMethod(),
                        event.getRequestMethod(),
                        event.getOperatorType(),
                        event.getOperName(),
                        event.getDeptName(),
                        event.getOperUrl(),
                        event.getOperIp(),
                        null,
                        event.getOperParam(),
                        event.getJsonResult(),
                        event.getStatus(),
                        event.getErrorMsg(),
                        event.getOperTime(),
                        event.getCostTime());
        if (!Boolean.TRUE.equals(operLogAddCmdExe.execute(cmd))) {
            throw new IllegalStateException("操作审计日志写入失败");
        }
    }
}
