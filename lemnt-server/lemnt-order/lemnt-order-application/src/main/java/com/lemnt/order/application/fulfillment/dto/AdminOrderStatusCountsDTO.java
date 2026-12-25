package com.lemnt.order.application.fulfillment.dto;

import java.io.Serializable;
import java.util.Map;

/** 全量状态分组，列表状态页签使用，不混合支付汇总。 */
public record AdminOrderStatusCountsDTO(long total, Map<String, Long> counts)
        implements Serializable {}
