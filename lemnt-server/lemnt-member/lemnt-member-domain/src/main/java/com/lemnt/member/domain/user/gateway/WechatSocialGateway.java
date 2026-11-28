package com.lemnt.member.domain.user.gateway;

import java.util.List;

/**
 * 微信小程序开放接口边界：生成小程序码与读取订阅消息模板列表。
 *
 * <p>两者都需要微信 access_token；本服务不缓存令牌，每次调用现取，避免为此引入 Redis 依赖。
 * 小程序低频调用可接受，若后续调用量上升应在基础设施层加带 TTL 的缓存。
 */
public interface WechatSocialGateway {

    /**
     * 生成不限制数量的小程序码。
     *
     * @param scene 进入小程序携带的场景值
     * @param page 落地页面路径，为空时进入首页
     * @return PNG 图片的 Base64 内容
     */
    String qrCode(String scene, String page);

    /**
     * 读取已配置的订阅消息模板编号列表；渠道未返回时为空列表。
     */
    List<String> subscribeTemplates();
}
