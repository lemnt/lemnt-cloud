package com.lemnt.member.adapter.admin.user.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;

@Schema(description = "仅供已授权后台关联列表展示的会员摘要")
public record MemberBriefRes(
        @Schema(description = "会员编号") Long id,
        @Schema(description = "当前会员昵称，非订单历史快照") String nickname,
        @Schema(description = "当前会员头像地址") String avatar)
        implements Serializable {}
