package com.lemnt.order.domain.order.gateway;

import com.lemnt.order.domain.order.model.OrderEvent;

/** 订单事务回查和已提交事件的消费入口。 */
public interface OrderEventHandler {
    /** 等待同一订单的写事务完成后判断结果，数据库故障必须向上抛出。 */
    boolean committed(OrderEvent event);

    /** 业务处理失败时抛出异常，由消息队列重试。 */
    void handle(OrderEvent event);
}
