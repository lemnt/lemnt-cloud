package com.lemnt.system.infrastructure.file.gateway;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.common.oss.config.MinioProperties;
import com.lemnt.system.domain.file.gateway.SharedImageStorage;

import io.minio.MinioClient;
import io.minio.PutObjectArgs;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.net.URI;

@Component
@RequiredArgsConstructor
public class SharedImageStorageImpl implements SharedImageStorage {
    private final MinioProperties properties;
    private final MinioClient client;

    @Override
    public Target target(String serverKey) {
        String bucket = properties.getBucketName();
        String base = properties.getUrl();
        if (base == null || bucket == null || !bucket.matches("[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]"))
            throw new ServiceException("共享素材存储未配置", 503);
        try {
            URI uri = URI.create(base);
            if (!"https".equalsIgnoreCase(uri.getScheme())
                    || uri.getHost() == null
                    || uri.getUserInfo() != null
                    || uri.getQuery() != null
                    || uri.getFragment() != null
                    || !uri.normalize().equals(uri)) throw new IllegalArgumentException();
            String url = uri.toASCIIString().replaceAll("/+$", "") + "/" + bucket + "/" + serverKey;
            if (url.length() > 500) throw new IllegalArgumentException();
            return new Target(bucket, serverKey, url);
        } catch (IllegalArgumentException e) {
            throw new ServiceException("共享素材需要有效的 HTTPS 公开地址", 503);
        }
    }

    @Override
    public void put(Target target, byte[] bytes, String mime) {
        try {
            client.putObject(
                    PutObjectArgs.builder().bucket(target.bucket()).object(target.key()).stream(
                                    new ByteArrayInputStream(bytes), (long) bytes.length, -1L)
                            .contentType(mime)
                            .build());
        } catch (Exception e) {
            throw new ServiceException("共享素材未完成写入，可重新上传同一图片", 503);
        }
    }
}
