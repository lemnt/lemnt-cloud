package com.lemnt.member.adapter.admin.user.req;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.io.Serializable;
import java.util.List;

@Schema(description = "会员关联列表批量摘要请求")
public record MemberBriefReq(
        @Schema(description = "会员编号列表，最多100项") @NotEmpty @Size(max = 100) List<@Positive Long> ids)
        implements Serializable {}
