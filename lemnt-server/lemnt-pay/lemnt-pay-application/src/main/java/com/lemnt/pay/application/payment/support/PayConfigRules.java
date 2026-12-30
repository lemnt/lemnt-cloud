package com.lemnt.pay.application.payment.support;

import com.lemnt.common.core.utils.JsonUtils;
import com.lemnt.pay.domain.channel.model.PaymentChannel;

import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Base64;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.UnaryOperator;
import com.lemnt.pay.application.payment.dto.ChannelField;
import java.util.List;
import java.util.stream.Stream;

/**
 * 支付渠道配置的入参校验，统一避免各执行器重复。
 */
public final class PayConfigRules {

    private PayConfigRules() {}

    public static void page(int pageNum, int pageSize) {
        if (pageNum < 1 || pageNum > 1000000 || pageSize < 1 || pageSize > 100) {
            throw new IllegalArgumentException("分页参数不合法");
        }
    }

    public static void status(Integer status) {
        if (status == null || (status != 0 && status != 1)) {
            throw new IllegalArgumentException("状态只能为0启用或1停用");
        }
    }

    public static String required(String value, int max, String field) {
        if (value == null || value.isBlank() || value.trim().length() > max) {
            throw new IllegalArgumentException(field + "不能为空且不超过" + max + "字");
        }
        return value.trim();
    }

    public static String optional(String value, int max, String field) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String text = value.trim();
        if (text.length() > max) {
            throw new IllegalArgumentException(field + "不超过" + max + "字");
        }
        return text;
    }

    /** 小图标随渠道返回，兼容已保存的 HTTP(S) 图片地址。先检查尺寸再解码。 */
    public static String icon(String value) {
        String prefix = "data:image/png;base64,";
        if (value == null || !value.startsWith(prefix)) return url(value, "渠道图标", 500);
        if (value.length() > 24576) throw new IllegalArgumentException("渠道图标过大");
        var reader = ImageIO.getImageReadersByFormatName("PNG").next();
        try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(
                Base64.getDecoder().decode(value.substring(prefix.length()))))) {
            reader.setInput(stream, true, true);
            int width = reader.getWidth(0);
            int height = reader.getHeight(0);
            if (width <= 0 || height <= 0 || width > 64 || height > 64)
                throw new IllegalArgumentException("图标尺寸无效");
            reader.read(0);
            return value;
        } catch (IOException | RuntimeException error) {
            throw new IllegalArgumentException("渠道图标须为不超过64×64的有效PNG图片");
        } finally {
            reader.dispose();
        }
    }

    public static String url(String value, String field) {
        return url(value, field, 255);
    }

    public static String url(String value, String field, int max) {
        String text = optional(value, max, field);
        if (text == null) return null;
        URI uri;
        try {
            uri = URI.create(text);
        } catch (IllegalArgumentException error) {
            throw new IllegalArgumentException(field + "须为有效的 HTTP(S) 地址");
        }
        if ((!"https".equalsIgnoreCase(uri.getScheme())
                        && !"http".equalsIgnoreCase(uri.getScheme()))
                || uri.getHost() == null
                || uri.getRawUserInfo() != null
                || uri.getRawFragment() != null
                || uri.getPort() == 0
                || uri.getPort() > 65535) {
            throw new IllegalArgumentException(field + "须为有效的 HTTP(S) 地址");
        }
        return text;
    }

    /**
     * 只接受当前系统声明支持的渠道编码，避免存入无法识别的渠道。
     */
    public static String channelCode(String value) {
        String text = required(value, 32, "渠道编码");
        if (Arrays.stream(PaymentChannel.values())
                .noneMatch(channel -> channel.name().equals(text))) {
            throw new IllegalArgumentException("不支持的渠道编码");
        }
        return text;
    }

    public static BigDecimal feeRate(BigDecimal value) {
        if (value == null) {
            return null;
        }
        if (value.signum() < 0 || value.compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new IllegalArgumentException("渠道费率须在0至100之间");
        }
        return value.setScale(2, RoundingMode.DOWN);
    }

    private static final String MASK = "********";

    /** 只返回当前渠道明确声明的参数，敏感值统一替换。 */
    public static Map<String, String> display(String code, List<ChannelField> custom,
            String config, UnaryOperator<String> mask) {
        var result = new LinkedHashMap<String, String>();
        if (config == null || config.isBlank()) return result;
        var values = JsonUtils.toMap(config);
        Stream.concat(ChannelDefinitions.fields(code).stream(), custom.stream()).forEach(field -> {
            if (values.get(field.key()) instanceof String text && !text.isBlank())
                result.put(field.key(), field.sensitive() ? mask.apply(text) : text);
        });
        return result;
    }

    /** 用新定义合并参数，删除已移除的扩展值，避免再添加同名字段时泄露原值。 */
    public static String config(String code, String input, String existing, int status, String custom) {
        var fields = new LinkedHashMap<String, ChannelField>();
        Stream.concat(ChannelDefinitions.fields(code).stream(), ChannelDefinitions.custom(custom).stream())
                .forEach(field -> fields.put(field.key(), field));
        var values = new LinkedHashMap<String, Object>();
        Map<String, Object> patch;
        try {
            if (existing != null && !existing.isBlank()) values.putAll(JsonUtils.toMap(existing));
            patch = input == null || input.isBlank() ? Map.of() : JsonUtils.toMap(input);
        } catch (RuntimeException e) {
            throw new IllegalArgumentException("渠道配置格式不正确");
        }
        if (patch == null) throw new IllegalArgumentException("渠道参数不能为空");
        values.keySet().removeIf(key -> key.startsWith("ext_") && !fields.containsKey(key));
        patch.forEach((key, raw) -> {
            var field = fields.get(key);
            if (field == null || !(raw instanceof String text))
                throw new IllegalArgumentException("渠道参数不合法");
            if (field.sensitive() && (text.isBlank() || MASK.equals(text.trim()))) return;
            if (text.isBlank()) values.remove(key);
            else values.put(key, text.trim());
        });
        for (var field : fields.values()) {
            if (!(values.get(field.key()) instanceof String text) || text.isBlank()) {
                if (status == 0 && field.required()) throw new IllegalArgumentException("缺少" + field.label());
                continue;
            }
            if ((field.minLength() != null && text.length() < field.minLength())
                    || (field.maxLength() != null && text.length() > field.maxLength()))
                throw new IllegalArgumentException(field.label() + "长度不合法");
            if ("url".equals(field.type())) url(text, field.label());
            if ("number".equals(field.type()) && !text.matches("-?[0-9]+([.][0-9]+)?"))
                throw new IllegalArgumentException(field.label() + "须为数字");
        }
        return values.isEmpty() ? null : optional(JsonUtils.toJsonStr(values), 16000, "渠道配置");
    }
}
