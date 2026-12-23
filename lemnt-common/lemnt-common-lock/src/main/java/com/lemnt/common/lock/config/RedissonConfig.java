package com.lemnt.common.lock.config;

import com.baomidou.lock.spring.boot.autoconfigure.LockAutoConfiguration;
import org.redisson.Redisson;
import org.redisson.api.RedissonClient;
import org.redisson.config.Config;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;

import lombok.extern.slf4j.Slf4j;

import java.util.List;

/**
 * RedissonConfig配置
 *
 * @author wangxx
 * @version 1.0.0
 * @date 2025/11/9 16:48
 */
@Slf4j
@AutoConfiguration(before = LockAutoConfiguration.class)
public class RedissonConfig {

    @Value("${spring.redis.cluster.nodes:}")
    private List<String> clusterNodes;

    @Value("${spring.redis.cluster.max-redirects:3}")
    private Integer maxRedirects;

    @Value("${spring.redis.host:127.0.0.1}")
    private String host;

    @Value("${spring.redis.port:6379}")
    private Integer port;

    @Value("${spring.redis.database:0}")
    private Integer database;

    @Value("${spring.redis.username:default}")
    private String username;

    @Value("${spring.redis.password:}")
    private String password;

    @ConditionalOnMissingBean
    @Bean(destroyMethod = "shutdown")
    public RedissonClient redissonClient() {
        Config config = new Config();
        // 用户名/密码统一在 Config 上设置，单机与集群配置会继承该值
        config.setUsername(username);
        config.setPassword(password.isEmpty() ? null : password);
        if (clusterNodes != null && !clusterNodes.isEmpty()) {
            // 集群模式
            String[] nodes =
                    clusterNodes.stream()
                            .map(String::trim)
                            .map(n -> n.startsWith("redis://") ? n : "redis://" + n)
                            .toArray(String[]::new);

            config.useClusterServers()
                    .addNodeAddress(nodes)
                    .setScanInterval(2000)
                    .setMasterConnectionPoolSize(16)
                    .setMasterConnectionMinimumIdleSize(8)
                    .setSlaveConnectionPoolSize(8)
                    .setSlaveConnectionMinimumIdleSize(8)
                    .setIdleConnectionTimeout(10000)
                    .setConnectTimeout(10000)
                    .setTimeout(3000);

            log.info(
                    "[RedissonConfig] RedissonClient initialized in cluster mode: {}",
                    String.join(",", nodes));
        } else {
            // 单节点模式
            String address = "redis://" + host + ":" + port;
            config.useSingleServer()
                    .setAddress(address)
                    .setDatabase(database)
                    .setConnectionPoolSize(16)
                    .setConnectionMinimumIdleSize(8)
                    .setIdleConnectionTimeout(10000)
                    .setConnectTimeout(10000)
                    .setTimeout(3000);

            log.info(
                    "[RedissonConfig] RedissonClient initialized in single server mode: {}",
                    address);
        }
        return Redisson.create(config);
    }
}
