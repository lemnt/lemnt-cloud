package com.lemnt.system.infrastructure.file.gateway;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.lemnt.system.domain.file.gateway.SharedImageCatalog;
import com.lemnt.system.domain.file.model.SharedImage;
import com.lemnt.system.infrastructure.file.dataobject.SharedImageDO;
import com.lemnt.system.infrastructure.file.mapper.SharedImageMapper;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
public class SharedImageCatalogImpl implements SharedImageCatalog {
    private final SharedImageMapper mapper;

    private static SharedImage model(SharedImageDO d) {
        return d == null
                ? null
                : new SharedImage(
                        d.getId(),
                        d.getOwnerId(),
                        d.getDisplayName(),
                        d.getBucket(),
                        d.getObjectKey(),
                        d.getObjectUrl(),
                        d.getMediaType(),
                        d.getByteSize(),
                        d.getState(),
                        d.getCreatedAt());
    }

    public void stage(
            long ownerId,
            String name,
            String bucket,
            String key,
            String url,
            String type,
            int size) {
        mapper.stage(ownerId, name, bucket, key, url, type, size);
    }

    public SharedImage byUrl(String url) {
        return model(
                mapper.selectOne(
                        Wrappers.<SharedImageDO>lambdaQuery()
                                .eq(SharedImageDO::getObjectUrl, url)));
    }

    public SharedImage byId(long id) {
        return model(mapper.selectById(id));
    }

    private int change(long id, Long owner, String from, String to) {
        return mapper.update(
                null,
                Wrappers.<SharedImageDO>lambdaUpdate()
                        .eq(SharedImageDO::getId, id)
                        .eq(SharedImageDO::getScope, "COMMERCE")
                        .eq(owner != null, SharedImageDO::getOwnerId, owner)
                        .eq(SharedImageDO::getState, from)
                        .set(SharedImageDO::getState, to));
    }

    public int activate(long id) {
        return change(id, null, "PENDING", "ACTIVE");
    }

    public int archive(long id, long ownerId) {
        return change(id, ownerId, "ACTIVE", "ARCHIVED");
    }

    public int restore(long id, long ownerId) {
        return change(id, ownerId, "ARCHIVED", "ACTIVE");
    }

    public List<SharedImage> list(
            long viewer, boolean archive, String word, long offset, int limit) {
        return mapper.search(viewer, archive, word, offset, limit).stream()
                .map(SharedImageCatalogImpl::model)
                .toList();
    }

    public long count(long viewer, boolean archive, String word) {
        return mapper.countSearch(viewer, archive, word);
    }
}
