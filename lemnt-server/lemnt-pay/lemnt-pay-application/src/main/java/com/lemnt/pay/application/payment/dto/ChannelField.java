package com.lemnt.pay.application.payment.dto;

import java.io.Serializable;

/** 渠道参数定义，按列表顺序展示，必填规则只在启用时生效。 */
public record ChannelField(String key, String label, String type, boolean required,
        boolean sensitive, String placeholder, Integer minLength, Integer maxLength)
        implements Serializable {}
