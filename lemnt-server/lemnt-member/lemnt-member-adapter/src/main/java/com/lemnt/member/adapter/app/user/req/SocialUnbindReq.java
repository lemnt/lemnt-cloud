package com.lemnt.member.adapter.app.user.req;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.io.Serializable;

/**
 * 社交账号解绑请求。
 */
@Schema(description = "社交账号解绑请求")
public record SocialUnbindReq(
        @Schema(description = "社交类型：wechat_mini微信小程序、wechat_mp微信公众号", example = "wechat_mini")
                @NotBlank(message = "社交类型不能为空")
                @Size(max = 32, message = "社交类型长度不能超过32")
                String socialType)
        implements Serializable {}
