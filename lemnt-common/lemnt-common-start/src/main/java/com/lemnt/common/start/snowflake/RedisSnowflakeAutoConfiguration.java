package com.lemnt.common.start.snowflake;

import com.lemnt.common.core.constant.CacheConstants;
import com.lemnt.common.redis.lease.WorkerIdAssigner;
import com.lemnt.common.snowflake.core.SafeSnowflake;
import com.lemnt.common.snowflake.utils.SnowflakeUtils;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

import cn.hutool.core.lang.Snowflake;

import java.time.Duration;

/** 显式启用 Redis 工作节点租约，并使用分配到的 workerId 创建发号组件。 */
@AutoConfiguration
@EnableScheduling
@EnableConfigurationProperties(SnowflakeProperties.class)
@ConditionalOnProperty(
        prefix = "snowflake",
        name = "enabled",
        havingValue = "true",
        matchIfMissing = true)
@ConditionalOnClass(name = "cn.hutool.core.lang.Snowflake")
public class RedisSnowflakeAutoConfiguration {

    @Bean
    @ConditionalOnMissingBean
    public WorkerIdAssigner workerIdAssigner(
            StringRedisTemplate stringRedisTemplate,
            SnowflakeProperties properties,
            @Value("${spring.application.name:default-service}") String serviceName) {
        return new WorkerIdAssigner(
                stringRedisTemplate,
                workerId ->
                        String.format(
                                CacheConstants.SNOWFLAKE_WORKER_KEY,
                                properties.getEnv(),
                                serviceName,
                                properties.getDatacenterId(),
                                workerId),
                properties.getMaxWorkerId(),
                Duration.ofSeconds(properties.getExpireSeconds()),
                serviceName);
    }

    @Bean
    WorkerIdLeaseRenewal workerIdLeaseRenewal(WorkerIdAssigner assigner) {
        return new WorkerIdLeaseRenewal(assigner);
    }

    @Bean
    @ConditionalOnMissingBean
    public Snowflake snowflake(WorkerIdAssigner assigner, SnowflakeProperties properties) {
        return new SafeSnowflake(assigner.getWorkerId(), properties.getDatacenterId());
    }

    @Bean
    @ConditionalOnMissingBean
    public SnowflakeUtils idGenerator(Snowflake snowflake) {
        return new SnowflakeUtils(snowflake);
    }

    /** 按 Snowflake 配置的毫秒间隔续约。 */
    record WorkerIdLeaseRenewal(WorkerIdAssigner assigner) {
        @Scheduled(fixedDelayString = "${snowflake.renew-interval-ms:30000}")
        public void renew() {
            assigner.renewLease();
        }
    }
}
