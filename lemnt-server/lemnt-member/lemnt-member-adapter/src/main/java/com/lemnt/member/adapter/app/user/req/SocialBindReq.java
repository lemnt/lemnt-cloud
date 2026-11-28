package com.lemnt.member.adapter.app.user.req;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.io.Serializable;

/**
 * 社交账号绑定请求。
 */
@Schema(description = "社交账号绑定请求")
public record SocialBindReq(
        @Schema(description = "社交类型：wechat_mini微信小程序、wechat_mp微信公众号", example = "wechat_mini")
                @NotBlank(message = "社交类型不能为空")
                @Size(max = 32, message = "社交类型长度不能超过32")
                String socialType,
        @Schema(description = "渠道一次性登录凭证，小程序为 wx.login 返回的 code")
                @NotBlank(message = "登录凭证不能为空")
                @Size(max = 128, message = "登录凭证长度不能超过128")
                String code)
        implements Serializable {

    @Override
    public String toString() {
        return "SocialBindReq[socialType=" + socialType + ", code=redacted]";
    }
}
