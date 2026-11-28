package com.lemnt.member.adapter.app.user.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;

/**
 * 社交账号绑定响应。
 */
@Schema(description = "社交账号绑定响应")
public record SocialUserRes(
        @Schema(description = "会员编号") Long memberId,
        @Schema(description = "社交类型：wechat_mini微信小程序、wechat_mp微信公众号") String socialType,
        @Schema(description = "社交平台用户标识") String openId,
        @Schema(description = "社交平台昵称") String nickname,
        @Schema(description = "社交平台头像地址") String avatar)
        implements Serializable {}
