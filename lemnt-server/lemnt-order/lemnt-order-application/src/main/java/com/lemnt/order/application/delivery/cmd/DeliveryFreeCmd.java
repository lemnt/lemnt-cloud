package com.lemnt.order.application.delivery.cmd;

import java.io.Serializable;
import java.util.List;

/**
 * 运费包邮规则输入。
 */
public record DeliveryFreeCmd(Long id, List<Integer> areaIds, Integer freePrice, Integer freeCount)
        implements Serializable {}
