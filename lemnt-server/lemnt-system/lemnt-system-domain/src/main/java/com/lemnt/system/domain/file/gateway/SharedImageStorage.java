package com.lemnt.system.domain.file.gateway;

public interface SharedImageStorage {
    record Target(String bucket, String key, String url) {}

    Target target(String serverKey);

    void put(Target target, byte[] bytes, String mime);
}
