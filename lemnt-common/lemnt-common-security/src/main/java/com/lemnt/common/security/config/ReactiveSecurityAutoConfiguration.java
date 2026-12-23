package com.lemnt.common.security.config;

import com.lemnt.common.security.service.TokenService;

import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Import;

/** 响应式应用装配令牌校验所需 Bean，Servlet 应用由适配层自动配置处理。 */
@AutoConfiguration
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.REACTIVE)
@Import({TokenConfig.class, TokenService.class})
public class ReactiveSecurityAutoConfiguration {}
