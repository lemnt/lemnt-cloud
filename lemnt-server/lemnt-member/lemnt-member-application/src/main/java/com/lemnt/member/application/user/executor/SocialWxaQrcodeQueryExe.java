package com.lemnt.member.application.user.executor;

import com.lemnt.member.application.user.cmd.SocialWxaQrcodeCmd;
import com.lemnt.member.domain.user.gateway.WechatSocialGateway;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * 小程序码生成查询。
 */
@Component
@RequiredArgsConstructor
public class SocialWxaQrcodeQueryExe {

    private final WechatSocialGateway wechatSocialGateway;

    /**
     * 生成不限制数量的小程序码。
     *
     * @param cmd 场景与落地页
     * @return PNG 图片的 Base64 内容
     */
    public String execute(SocialWxaQrcodeCmd cmd) {
        return wechatSocialGateway.qrCode(
                cmd == null ? null : cmd.scene(), cmd == null ? null : cmd.page());
    }
}
