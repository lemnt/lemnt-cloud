package com.lemnt.system.domain.file.gateway;

import com.lemnt.system.domain.file.model.SharedImage;

import java.util.List;

public interface SharedImageCatalog {
    void stage(
            long ownerId,
            String name,
            String bucket,
            String key,
            String url,
            String type,
            int size);

    SharedImage byUrl(String url);

    SharedImage byId(long id);

    int activate(long id);

    int archive(long id, long ownerId);

    int restore(long id, long ownerId);

    List<SharedImage> list(long viewer, boolean archive, String word, long offset, int limit);

    long count(long viewer, boolean archive, String word);
}
