package com.lemnt.common.start.config;

import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.Profiles;

/** 启动业务组件前确认生产包、运行环境和配置中心一致，错误信息不输出凭据。 */
public final class ProductionConfigGuard
        implements ApplicationContextInitializer<ConfigurableApplicationContext> {
    @Override
    public void initialize(ConfigurableApplicationContext context) {
        var env = context.getEnvironment();
        boolean production = env.acceptsProfiles(Profiles.of("prod"));
        String config = env.getProperty("spring.cloud.nacos.config.namespace");
        String discovery = env.getProperty("spring.cloud.nacos.discovery.namespace");
        if (!production && !"prod".equals(config) && !"prod".equals(discovery)) return;
        if (!production || !"prod".equals(config) || !"prod".equals(discovery)
                || env.getActiveProfiles().length != 1) {
            throw new IllegalStateException("生产环境必须使用 prod 构建和独立的 prod 配置与注册命名空间");
        }
        for (String key : new String[] {"NACOS_HOST", "NACOS_USERNAME", "NACOS_PASSWORD"}) {
            if (env.getProperty(key, "").isBlank()) {
                throw new IllegalStateException("生产部署缺少环境配置：" + key);
            }
        }
        String password = env.getProperty("spring.cloud.nacos.password", "");
        if (password.isBlank() || "123456".equals(password) || "nacos".equals(password)) {
            throw new IllegalStateException("生产环境禁止使用默认配置中心密码");
        }
        if (env.getProperty("payment.sandbox.enabled", Boolean.class, false)) {
            throw new IllegalStateException("生产环境禁止启用沙箱支付");
        }
    }
}
