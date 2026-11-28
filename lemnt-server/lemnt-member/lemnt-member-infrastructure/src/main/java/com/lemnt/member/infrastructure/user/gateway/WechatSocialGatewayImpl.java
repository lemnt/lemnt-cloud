package com.lemnt.member.infrastructure.user.gateway;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.common.core.utils.JsonUtils;
import com.lemnt.member.domain.user.gateway.WechatSocialGateway;
import com.lemnt.member.infrastructure.user.config.MemberWechatProperties;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Map;

/**
 * 调用微信小程序开放接口生成小程序码与读取订阅消息模板列表。
 *
 * <p>access_token 每次调用现取（stable_token），不落 Redis：会员侧当前没有 Redis 依赖，
 * 为两个低频接口引入缓存组件不划算。若调用量上升，应改为带 TTL 的缓存并处理并发刷新。
 */
@Component
@RequiredArgsConstructor
public class WechatSocialGatewayImpl implements WechatSocialGateway {

    private static final String STABLE_TOKEN_URL = "https://api.weixin.qq.com/cgi-bin/stable_token";
    private static final String WXA_QRCODE_URL = "https://api.weixin.qq.com/wxa/getwxacodeunlimit";
    private static final String WXA_TEMPLATE_URL = "https://api.weixin.qq.com/wxa/msgtemplate/get";
    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(5);
    private static final Duration REQUEST_TIMEOUT = Duration.ofSeconds(10);

    private final MemberWechatProperties properties;
    private final HttpClient httpClient =
            HttpClient.newBuilder().connectTimeout(CONNECT_TIMEOUT).build();

    @Override
    public String qrCode(String scene, String page) {
        if (scene == null || scene.isBlank() || scene.length() > 32) {
            throw new ServiceException("小程序码场景值不合法", 400);
        }
        String url = WXA_QRCODE_URL + "?access_token=" + encode(accessToken());
        String body =
                "{\"scene\":\""
                        + escape(scene)
                        + "\""
                        + (page == null || page.isBlank()
                                ? ""
                                : ",\"page\":\"" + escape(page) + "\"")
                        + ",\"check_path\":false,\"env_version\":\"release\"}";
        byte[] payload = postForBytes(url, body);
        // 微信成功时返回图片二进制，失败时返回 JSON；以首字节区分，避免把错误响应当成图片
        if (payload.length > 0 && payload[0] == '{') {
            throw new ServiceException(
                    "小程序码生成失败：" + errorMessage(new String(payload, StandardCharsets.UTF_8)), 500);
        }
        return Base64.getEncoder().encodeToString(payload);
    }

    @Override
    public List<String> subscribeTemplates() {
        String url = WXA_TEMPLATE_URL + "?access_token=" + encode(accessToken());
        String body = postForString(url, "{\"action\":\"list\"}");
        Map<String, Object> parsed = JsonUtils.toMap(body);
        if (parsed == null) {
            throw new ServiceException("订阅消息模板响应不是合法JSON", 500);
        }
        Object errorCode = parsed.get("errcode");
        if (errorCode != null && !"0".equals(String.valueOf(errorCode))) {
            throw new ServiceException("订阅消息模板读取失败：" + parsed.get("errmsg"), 500);
        }
        // 微信该接口的列表字段在不同版本下为 list 或 id_list，两者都兼容
        Object rows = parsed.get("list") != null ? parsed.get("list") : parsed.get("id_list");
        if (!(rows instanceof List<?> list)) {
            return List.of();
        }

        return list.stream()
                .map(
                        row ->
                                row instanceof Map<?, ?> map
                                        ? String.valueOf(
                                                map.get("tdid") != null
                                                        ? map.get("tdid")
                                                        : map.get("id"))
                                        : String.valueOf(row))
                .filter(value -> !value.isBlank() && !"null".equals(value))
                .toList();
    }

    private String accessToken() {
        String appId = properties.getAppId();
        String secret = properties.getSecret();
        if (appId == null || appId.isBlank() || secret == null || secret.isBlank()) {
            throw new ServiceException("微信接口未配置小程序凭证", 500);
        }
        String body =
                postForString(
                        STABLE_TOKEN_URL,
                        "{\"grant_type\":\"client_credential\",\"appid\":\""
                                + escape(appId)
                                + "\",\"secret\":\""
                                + escape(secret)
                                + "\"}");
        Map<String, Object> parsed = JsonUtils.toMap(body);
        Object token = parsed == null ? null : parsed.get("access_token");
        if (token == null || String.valueOf(token).isBlank()) {
            throw new ServiceException("微信access_token获取失败", 500);
        }
        return String.valueOf(token);
    }

    private String postForString(String url, String json) {
        HttpResponse<String> response =
                send(url, json, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));

        return response.body();
    }

    private byte[] postForBytes(String url, String json) {
        return send(url, json, HttpResponse.BodyHandlers.ofByteArray()).body();
    }

    private <T> HttpResponse<T> send(String url, String json, HttpResponse.BodyHandler<T> handler) {
        HttpRequest request =
                HttpRequest.newBuilder(URI.create(url))
                        .timeout(REQUEST_TIMEOUT)
                        .header("Content-Type", "application/json; charset=utf-8")
                        .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                        .build();
        HttpResponse<T> response;
        try {
            response = httpClient.send(request, handler);
        } catch (IOException exception) {
            throw new ServiceException("微信请求失败", 500);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new ServiceException("微信请求被中断", 500);
        }
        if (response.statusCode() != 200) {
            throw new ServiceException("微信响应状态异常", 500);
        }
        return response;
    }

    private String errorMessage(String body) {
        Map<String, Object> parsed = JsonUtils.toMap(body);
        return parsed == null ? body : String.valueOf(parsed.get("errmsg"));
    }

    private String escape(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    private String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
