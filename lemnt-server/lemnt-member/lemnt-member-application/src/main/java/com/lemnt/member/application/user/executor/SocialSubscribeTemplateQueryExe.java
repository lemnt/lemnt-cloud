package com.lemnt.member.application.user.executor;

import com.lemnt.member.domain.user.gateway.WechatSocialGateway;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.util.List;

/**
 * 订阅消息模板列表查询。
 */
@Component
@RequiredArgsConstructor
public class SocialSubscribeTemplateQueryExe {

    private final WechatSocialGateway wechatSocialGateway;

    /**
     * 读取已配置的订阅消息模板编号；渠道无返回时为空列表。
     */
    public List<String> execute() {
        return wechatSocialGateway.subscribeTemplates();
    }
}
