package com.lemnt.member.adapter.admin.user.req;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.*;

import java.io.Serializable;
import java.util.List;

@Schema(description = "批量追加标签；保留已有关系")
public record BatchTagsAppendReq(
        @Schema(description = "选中的会员，最多20人") @NotEmpty @Size(max = 20)
                List<@NotNull @Positive Long> memberIds,
        @Schema(description = "要追加的标签，最多10个") @NotEmpty @Size(max = 10)
                List<@NotNull @Positive Long> tagIds)
        implements Serializable {}
