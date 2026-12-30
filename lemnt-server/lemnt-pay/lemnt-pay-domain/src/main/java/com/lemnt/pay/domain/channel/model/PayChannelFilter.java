package com.lemnt.pay.domain.channel.model;

import java.io.Serializable;

/**
 * 支付渠道配置分页筛选。
 */
public record PayChannelFilter(String code, Integer status, int pageNum, int pageSize)
        implements Serializable {}
