package com.lemnt.system.adapter.web.file.req;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.*;

import java.io.Serializable;

@Schema(description = "共享素材分页")
public record SharedImagePageReq(
        @Schema(description = "页号，从1起") @Min(1) Integer pageNum,
        @Schema(description = "每页条数（最多50）") @Min(1) @Max(50) Integer pageSize,
        @Schema(description = "是否只看自己的归档") Boolean archived,
        @Schema(description = "素材名称包含的字面量") @Size(max = 120) String keyword)
        implements Serializable {
    public SharedImagePageReq {
        pageNum = pageNum == null ? 1 : pageNum;
        pageSize = pageSize == null ? 12 : pageSize;
        archived = Boolean.TRUE.equals(archived);
    }
}
