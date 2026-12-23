package com.lemnt.common.adapter.config;

import com.lemnt.common.security.aspect.PreAuthorizeAspect;
import com.lemnt.common.security.auth.AuthLogic;
import com.lemnt.common.security.config.TokenConfig;
import com.lemnt.common.security.config.WebMvcConfig;
import com.lemnt.common.security.handler.GlobalExceptionHandler;
import com.lemnt.common.security.service.TokenService;

import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Import;

/** 通过自动配置注册会话鉴权、请求上下文拦截和 MVC 异常处理，仅对 Servlet 应用生效。 */
@AutoConfiguration
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
@Import({
    TokenConfig.class,
    TokenService.class,
    AuthLogic.class,
    PreAuthorizeAspect.class,
    WebMvcConfig.class,
    GlobalExceptionHandler.class
})
public class ServletSecurityAutoConfiguration {}
