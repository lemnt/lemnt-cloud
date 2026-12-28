package com.lemnt.order.application.aftersale.dto;

import java.util.Map;

/** 售后状态页签总数及各状态数量。 */
public record AfterSaleStatusCountsDTO(long total, Map<String, Long> counts) {}
