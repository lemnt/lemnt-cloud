package com.lemnt.pay.application.payment.support;

import com.lemnt.common.core.utils.JsonUtils;
import com.lemnt.pay.application.payment.dto.ChannelField;
import com.lemnt.pay.domain.channel.model.PaymentChannel;

import java.io.IOException;
import java.util.Base64;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** 内置定义同时用于后台表单、配置校验和脱敏，扩展字段使用独立前缀。 */
public final class ChannelDefinitions {
    private ChannelDefinitions() {}

    private static final Map<PaymentChannel, List<ChannelField>> DEFINITIONS = Map.of(
            PaymentChannel.WALLET, List.of(),
            PaymentChannel.WECHAT, List.of(
                    text("appId", "微信 AppID"),
                    text("mchId", "微信商户号"),
                    text("serialNo", "商户证书序列号"),
                    text("publicKeyId", "微信支付公钥 ID"),
                    new ChannelField("privateKey", "商户私钥（PEM）", "textarea", true, true, null, null, null),
                    new ChannelField("publicKey", "微信支付公钥（PEM）", "textarea", true, true, null, null, null),
                    new ChannelField("apiV3key", "API v3 密钥", "text", true, true, null, 32, 32),
                    new ChannelField("payNotifyUrl", "微信支付回调地址", "url", true, false,
                            "https://网关/trade/payment/notify/WECHAT", null, 255),
                    new ChannelField("refundNotifyUrl", "微信退款回调地址", "url", true, false,
                            "https://网关/trade/payment/notify/WECHAT/refund", null, 255)),
            PaymentChannel.SANDBOX, List.of(
                    new ChannelField("hmacSecret", "沙箱签名密钥", "text", true, true, null, 16, null)));
    private static final Map<String, String> ICONS = channels().stream()
            .collect(Collectors.toUnmodifiableMap(PaymentChannel::name, ChannelDefinitions::loadIcon));

    private static ChannelField text(String key, String label) {
        return new ChannelField(key, label, "text", true, false, null, null, null);
    }

    public static List<PaymentChannel> channels() {
        return DEFINITIONS.keySet().stream().sorted().toList();
    }

    public static boolean selectable(String code, boolean sandbox) {
        return channels().stream().anyMatch(c -> c.name().equals(code)
                && (c != PaymentChannel.SANDBOX || sandbox));
    }

    public static List<ChannelField> fields(String code) {
        return DEFINITIONS.getOrDefault(PaymentChannel.valueOf(code), List.of());
    }

    /** 默认图标随服务发布，不依赖第三方图片服务。 */
    private static String loadIcon(PaymentChannel channel) {
        try (var in = ChannelDefinitions.class.getResourceAsStream("/payment-icons/" + channel.name() + ".png")) {
            if (in == null) throw new IllegalStateException("缺少渠道图标 " + channel);
            return "data:image/png;base64," + Base64.getEncoder().encodeToString(in.readAllBytes());
        } catch (IOException e) {
            throw new IllegalStateException("读取渠道图标失败", e);
        }
    }

    public static String icon(String code) {
        return ICONS.get(code);
    }

    public static List<ChannelField> custom(String json) {
        return json == null ? List.of() : JsonUtils.toList(json, ChannelField.class);
    }

    /** 内置字段不可覆盖，已脱敏的值不能通过修改定义重新公开。 */
    public static String validate(String code, List<ChannelField> input, String existing) {
        if (input == null) return existing;
        if (input.size() > 32) throw new IllegalArgumentException("自定义参数最多32个");
        var keys = new HashSet<String>();
        var labels = new HashSet<String>();
        fields(code).forEach(field -> labels.add(field.label()));
        var previous = custom(existing);
        for (var field : input) {
            if (field == null || field.key() == null || !field.key().matches("ext_[A-Za-z][A-Za-z0-9_]{0,47}")
                    || !keys.add(field.key()) || field.label() == null || field.label().isBlank()
                    || field.label().length() > 48 || !labels.add(field.label().trim())
                    || field.type() == null || !Set.of("text", "textarea", "url", "number").contains(field.type())
                    || field.minLength() != null || field.maxLength() != null || field.placeholder() != null)
                throw new IllegalArgumentException("自定义参数定义无效或重复");
            if (!field.sensitive() && previous.stream().anyMatch(old -> old.key().equals(field.key()) && old.sensitive()))
                throw new IllegalArgumentException("敏感参数不能改为明文");
        }
        return input.isEmpty() ? null : JsonUtils.toJsonStr(input);
    }
}
