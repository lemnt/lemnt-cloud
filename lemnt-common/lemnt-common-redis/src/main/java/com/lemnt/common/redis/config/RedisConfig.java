package com.lemnt.common.redis.config;

import com.lemnt.common.redis.serializer.Fastjson2RedisSerializer;
import com.lemnt.common.redis.serializer.RedisSerializer;
import com.lemnt.common.redis.service.RedisHashService;
import com.lemnt.common.redis.service.RedisKeyService;
import com.lemnt.common.redis.service.RedisListService;
import com.lemnt.common.redis.service.RedisLuaService;
import com.lemnt.common.redis.service.RedisSetService;
import com.lemnt.common.redis.service.RedisStringService;
import com.lemnt.common.redis.service.RedisZSetService;

import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.data.redis.autoconfigure.DataRedisAutoConfiguration;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;

import java.util.concurrent.TimeUnit;

/**
 * Redis 配置
 * <p>
 * 业务服务只扫描自身包，Redis 操作服务需由本自动配置注册，避免依赖组件扫描范围。
 * </p>
 *
 * @author wangxx
 */
@AutoConfiguration(before = DataRedisAutoConfiguration.class)
@EnableCaching
@EnableConfigurationProperties(CacheProperties.class)
@Import({
    RedisHashService.class,
    RedisKeyService.class,
    RedisListService.class,
    RedisLuaService.class,
    RedisSetService.class,
    RedisStringService.class,
    RedisZSetService.class
})
public class RedisConfig {

    private final CacheProperties cacheProperties;

    public RedisConfig(CacheProperties cacheProperties) {
        this.cacheProperties = cacheProperties;
    }

    /**
     * 默认 Redis 序列化器
     */
    @Bean
    @ConditionalOnMissingBean(RedisSerializer.class)
    public RedisSerializer redisSerializer() {
        return new Fastjson2RedisSerializer();
    }

    /**
     * CacheManager 配置
     */
    @Bean
    public CacheManager cacheManager() {
        CaffeineCacheManager manager = new CaffeineCacheManager();
        manager.setCaffeine(
                Caffeine.newBuilder()
                        .maximumSize(cacheProperties.getMaxSize())
                        .expireAfterWrite(cacheProperties.getTtlSeconds(), TimeUnit.SECONDS)
                        .recordStats());
        return manager;
    }
}
