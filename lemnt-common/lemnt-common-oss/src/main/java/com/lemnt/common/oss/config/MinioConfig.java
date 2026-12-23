package com.lemnt.common.oss.config;

import com.lemnt.common.oss.service.OssFileService;
import com.lemnt.common.oss.service.OssFileValidator;

import io.minio.MinioClient;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.cloud.context.config.annotation.RefreshScope;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;

/**
 * Minio 自动配置
 * <p>
 * 未配置 minio.endpoint 时不装配；业务服务只扫描自身包，文件服务需由本配置注册。
 * </p>
 *
 * @author wangxx
 */
@AutoConfiguration
@ConditionalOnProperty(prefix = "minio", name = "endpoint")
@EnableConfigurationProperties(MinioProperties.class)
@Import({OssFileService.class, OssFileValidator.class})
public class MinioConfig {

    /**
     * Minio 客户端
     * <p>
     * Nacos 配置刷新后重建客户端，已有消费者通过刷新代理获取新地址和凭据。
     * </p>
     */
    @Bean
    @RefreshScope
    public MinioClient minioClient(MinioProperties properties) {
        return MinioClient.builder()
                .endpoint(properties.getEndpoint())
                .credentials(properties.getAccessKey(), properties.getSecretKey())
                .build();
    }
}
