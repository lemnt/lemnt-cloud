package com.lemnt.system.domain.file.model;

import java.time.LocalDateTime;

/** 仅包含服务端登记的商城共享图像，会员上传和业务自由 URL 不进入此表。 */
public record SharedImage(
        long id,
        long ownerId,
        String displayName,
        String bucket,
        String objectKey,
        String url,
        String mediaType,
        int byteSize,
        String state,
        LocalDateTime createdAt) {}
