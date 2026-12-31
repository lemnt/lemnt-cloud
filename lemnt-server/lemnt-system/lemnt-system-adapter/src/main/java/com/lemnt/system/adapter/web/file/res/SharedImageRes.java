package com.lemnt.system.adapter.web.file.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;
import java.time.LocalDateTime;

@Schema(description = "商城共享素材")
public record SharedImageRes(
        @Schema(description = "精确的素材编号") String id,
        @Schema(description = "素材显示名称") String name,
        @Schema(description = "已验证存储的 HTTPS 公开图片地址") String url,
        @Schema(description = "实际类型 JPEG 或 PNG") String type,
        @Schema(description = "重编码后实际字节数") int size,
        @Schema(description = "素材登记时间") LocalDateTime createdAt,
        @Schema(description = "是否为当前操作员上传") boolean mine)
        implements Serializable {}
