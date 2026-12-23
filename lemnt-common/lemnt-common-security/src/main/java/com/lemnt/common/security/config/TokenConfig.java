package com.lemnt.common.security.config;

import com.lemnt.common.security.properties.TokenProperties;
import com.lemnt.common.security.utils.JwtUtils;

import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 令牌配置
 *
 * <p>由需要校验令牌的服务显式导入，统一绑定和校验令牌配置。</p>
 *
 * @author wangxx
 */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(TokenProperties.class)
public class TokenConfig {

    /**
     * JWT 工具，密钥来自 {@link TokenProperties}，配置非法时应用启动阶段即失败
     */
    @Bean
    @ConditionalOnMissingBean
    public JwtUtils jwtUtils(TokenProperties tokenProperties) {
        return new JwtUtils(tokenProperties);
    }
}
