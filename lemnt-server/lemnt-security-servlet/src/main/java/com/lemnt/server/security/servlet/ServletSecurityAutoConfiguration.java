package com.lemnt.server.security.servlet;

import com.lemnt.common.security.aspect.PreAuthorizeAspect;
import com.lemnt.common.security.auth.AuthLogic;
import com.lemnt.common.security.config.TokenConfig;
import com.lemnt.common.security.config.WebMvcConfig;
import com.lemnt.common.security.handler.GlobalExceptionHandler;
import com.lemnt.common.security.service.TokenService;

import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Import;

/** 由 Servlet 服务显式启用会话鉴权、请求上下文拦截和 MVC 异常处理。 */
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
