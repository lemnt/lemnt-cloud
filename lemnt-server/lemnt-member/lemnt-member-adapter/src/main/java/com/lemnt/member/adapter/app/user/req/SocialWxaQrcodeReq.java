package com.lemnt.member.adapter.app.user.req;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.io.Serializable;

/**
 * 小程序码生成请求。
 */
@Schema(description = "小程序码生成请求")
public record SocialWxaQrcodeReq(
        @Schema(description = "进入小程序携带的场景值，最长32", example = "invite=1001")
                @NotBlank(message = "场景值不能为空")
                @Size(max = 32, message = "场景值长度不能超过32")
                String scene,
        @Schema(description = "落地页面路径，为空进入首页", example = "pages/index/index")
                @Size(max = 256, message = "页面路径长度不能超过256")
                String page)
        implements Serializable {}
