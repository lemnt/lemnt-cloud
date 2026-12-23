package com.lemnt.common.start.config;

import com.lemnt.common.start.shutdown.GracefulShutdownLifecycle;
import com.lemnt.common.start.shutdown.NacosDeregister;
import com.lemnt.common.start.shutdown.ShutdownHealthIndicator;
import com.lemnt.common.start.shutdown.ShutdownManager;

import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.context.annotation.Import;

/**
 * 停机与健康检查自动配置
 * <p>
 * 业务服务只扫描自身包，优雅停机与注册下线相关组件需由本配置注册。
 * </p>
 *
 * @author wangxx
 */
@AutoConfiguration
@Import({
    GracefulShutdownLifecycle.class,
    NacosDeregister.class,
    ShutdownHealthIndicator.class,
    ShutdownManager.class
})
public class StartAutoConfiguration {}
