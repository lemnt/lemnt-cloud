package com.lemnt.common.mq.constant;

import cn.hutool.core.text.StrPool;

/**
 * MQ常量
 *
 * @author wangxx
 * @version 1.0
 * @date 2025-11-03 11:50
 */
public interface MQConstants {

    /**
     * topic 后缀
     */
    String TOPIC_SUFFIX = StrPool.DASHED + "topic";

    /**
     * group 后缀
     */
    String GROUP_SUFFIX = StrPool.DASHED + "consumer" + StrPool.DASHED + "group";

    /**
     * tag 后缀
     */
    String TAG_SUFFIX = StrPool.DASHED + "tag";

    interface Service {

        String SYSTEM = "system";
        String ORDER = "order";
        String PRODUCT = "product";
        String PROMOTION = "promotion";
        String MEMBER = "member";
        String PAY = "pay";
    }

    /**
     * 业务前缀
     */
    interface Prefix {
        String ORDER = Service.ORDER + StrPool.DASHED;
        String SYSTEM = Service.SYSTEM + StrPool.DASHED;
    }

    /**
     * Topic 常量
     */
    interface Topic {
        /**
         * 订单事务事件主题，订单服务既是生产者也是消费者。
         */
        String ORDER_EFFECTS =
                "${lemnt.trade.mq.topic:lemnt-order-effects-${spring.profiles.active}}";

        String EXCEL_EXPORT_TASK = Prefix.SYSTEM + "excelexporttask" + TOPIC_SUFFIX;
        String EXCEL_IMPORT_TASK = Prefix.SYSTEM + "excelimporttask" + TOPIC_SUFFIX;
        String OPER_LOG_EVENT = Prefix.SYSTEM + "operlogevent" + TOPIC_SUFFIX;
    }

    /**
     * 消费组常量
     */
    interface Group {
        /**
         * 订单事件同组实例分摊消费进度，业务幂等由订单及售后单据保证。
         */
        String ORDER_EFFECTS =
                "${lemnt.trade.mq.group:lemnt-order-effects-consumer-${spring.profiles.active}}";

        String SYSTEM_EXCEL_EXPORT_TASK = Prefix.SYSTEM + "excelexporttask" + GROUP_SUFFIX;
        String SYSTEM_EXCEL_IMPORT_TASK = Prefix.SYSTEM + "excelimporttask" + GROUP_SUFFIX;
        String SYSTEM_OPER_LOG_EVENT = Prefix.SYSTEM + "operlogevent" + GROUP_SUFFIX;
    }

    /**
     * Tag 常量
     */
    interface Tag {
        String ORDER = Service.ORDER + TAG_SUFFIX;
        String SYSTEM = Service.SYSTEM + TAG_SUFFIX;
    }
}
