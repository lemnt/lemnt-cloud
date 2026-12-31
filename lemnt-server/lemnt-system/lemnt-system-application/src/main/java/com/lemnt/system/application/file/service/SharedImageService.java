package com.lemnt.system.application.file.service;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.common.domain.model.PageResult;
import com.lemnt.system.application.file.dto.SharedImageDTO;
import com.lemnt.system.domain.file.gateway.SharedImageCatalog;
import com.lemnt.system.domain.file.gateway.SharedImageStorage;
import com.lemnt.system.domain.file.model.SharedImage;

import lombok.RequiredArgsConstructor;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.Semaphore;

@Service
@RequiredArgsConstructor
public class SharedImageService {
    private final SharedImageCatalog catalog;
    private final SharedImageStorage storage;

    // 解码前限流，避免多个 800 万像素的原图同时占用堆内存。
    private final Semaphore decodeSlots = new Semaphore(2);

    @Value("${upload.image.max-size:2}")
    private int maxImageMiB = 2;

    private CatalogImageBytes readImage(InputStream input) throws IOException {
        if (maxImageMiB <= 0) throw new ServiceException("共享素材上传已停用", 503);
        if (!decodeSlots.tryAcquire()) throw new ServiceException("图片处理中，请稍后重试", 429);
        try {
            return CatalogImageBytes.read(input, Math.min(maxImageMiB, 5) * 1024 * 1024);
        } finally {
            decodeSlots.release();
        }
    }

    private static SharedImageDTO view(long owner, SharedImage i) {
        return new SharedImageDTO(
                Long.toString(i.id()),
                i.displayName(),
                i.url(),
                i.mediaType(),
                i.byteSize(),
                i.createdAt(),
                i.ownerId() == owner);
    }

    private static long actor(Long id) {
        if (id == null || id <= 0) throw new ServiceException("请使用后台账号登录", 403);
        return id;
    }

    private static String name(String value) {
        if (value == null) throw new ServiceException("缺少图片名称", 400);
        String n = value.strip();
        if (n.isEmpty()
                || n.codePointCount(0, n.length()) > 120
                || n.codePoints().anyMatch(Character::isISOControl)
                || n.indexOf('/') >= 0
                || n.indexOf((char) 92) >= 0)
            throw new ServiceException("图片名称须为 1–120 字且不含路径", 400);
        return n;
    }

    /** 不持有数据库事务跨越对象存储。PENDING 先落库；同人同图同存储地址可安全重试。 */
    public SharedImageDTO upload(Long operator, String fileName, InputStream input)
            throws IOException {
        long owner = actor(operator);
        String title = name(fileName);
        var image = readImage(input);
        var target =
                storage.target(
                        "commerce-images/"
                                + owner
                                + "/"
                                + image.digest()
                                + "."
                                + image.extension());
        catalog.stage(
                owner,
                title,
                target.bucket(),
                target.key(),
                target.url(),
                image.mime(),
                image.bytes().length);
        var row = catalog.byUrl(target.url());
        if (row == null
                || row.ownerId() != owner
                || !row.objectKey().equals(target.key())
                || !row.bucket().equals(target.bucket())
                || !row.mediaType().equals(image.mime())
                || row.byteSize() != image.bytes().length)
            throw new ServiceException("素材登记不一致，请核查", 409);
        if ("ARCHIVED".equals(row.state())) throw new ServiceException("素材已归档，请在我的归档中恢复", 409);
        if ("PENDING".equals(row.state())) {
            storage.put(target, image.bytes(), image.mime());
            catalog.activate(row.id());
        }
        return select(owner, row.id());
    }

    @Transactional(readOnly = true)
    public PageResult<SharedImageDTO> page(
            Long operator, boolean archived, String query, int page, int size) {
        long owner = actor(operator);
        String word = query == null ? "" : query.strip();
        if (word.length() > 120 || page < 1 || size < 1 || size > 50)
            throw new ServiceException("素材查询参数无效", 400);
        return PageResult.of(
                catalog.list(owner, archived, word, (long) (page - 1) * size, size).stream()
                        .map(i -> view(owner, i))
                        .toList(),
                catalog.count(owner, archived, word));
    }

    public SharedImageDTO select(Long operator, long id) {
        long owner = actor(operator);
        var row = catalog.byId(id);
        if (row == null || !"ACTIVE".equals(row.state()))
            throw new ServiceException("素材不存在或已归档", 404);
        return view(owner, row);
    }

    @Transactional
    public boolean archive(Long operator, long id, boolean restore) {
        long owner = actor(operator);
        if ((restore ? catalog.restore(id, owner) : catalog.archive(id, owner)) == 1) return true;
        var row = catalog.byId(id);
        if (row == null
                || row.ownerId() != owner
                || !row.state().equals(restore ? "ACTIVE" : "ARCHIVED"))
            throw new ServiceException("素材不可操作", 404);
        return true;
    }
}
