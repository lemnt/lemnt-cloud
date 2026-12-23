package com.lemnt.common.log.config;

import com.lemnt.common.log.aspect.LogAspect;
import com.lemnt.common.log.listener.producer.OperLogProducer;
import com.lemnt.common.log.service.AsyncLogService;

import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.context.annotation.Import;

/**
 * 操作日志自动配置
 * <p>
 * 业务服务只扫描自身包，操作日志切面与异步落库服务需由本配置注册。
 * </p>
 *
 * @author wangxx
 */
@AutoConfiguration
@Import({AsyncLogService.class, OperLogProducer.class, LogAspect.class})
public class LogAutoConfiguration {}
