package com.lemnt.promotion.adapter.app.promotion.req;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.io.Serializable;

/** 小程序客服消息发送请求。 */
@Schema(description = "小程序客服消息发送请求")
public record AppKefuMessageSendReq(
        @Schema(description = "消息类型：1文本、2图片") @NotNull Integer contentType,
        @Schema(description = "消息内容或图片地址") @NotBlank @Size(max = 2000) String content,
        @Schema(description = "发送动作编号，旧客户端可省略")
                @jakarta.validation.constraints.Pattern(regexp = "[A-Za-z0-9_-]{1,64}")
                String requestId)
        implements Serializable {
    public AppKefuMessageSendReq(Integer contentType, String content) {
        this(contentType, content, null);
    }
}
