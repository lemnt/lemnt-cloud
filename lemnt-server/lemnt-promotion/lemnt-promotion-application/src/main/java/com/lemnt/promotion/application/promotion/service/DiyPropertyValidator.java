package com.lemnt.promotion.application.promotion.service;

import com.lemnt.common.core.exception.ServiceException;

import com.alibaba.fastjson2.JSON;
import com.alibaba.fastjson2.JSONReader;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Consumer;
import java.util.regex.Pattern;

/** 草稿可保存未完成配置及旧组件；发布必须合法、完整且受支持。保留未读取的原始字段。 */
public final class DiyPropertyValidator {
    private static final Set<String> BASIC_COMPONENTS =
            Set.of("Carousel", "ImageBar", "TitleBar", "NoticeBar", "MenuGrid", "Divider");
    private static final Set<String> REFERENCE_COMPONENTS =
            Set.of("ProductList", "CategoryGrid", "CouponList", "SeckillList", "CombinationList");

    // 与 lemnt-miniapp/services/diyRender.js 的 ALLOWED_PAGES 保持一致。
    private static final Set<String> ALLOWED_PAGES =
            Set.of(
                    "store",
                    "search",
                    "category",
                    "index",
                    "member",
                    "member-login",
                    "product",
                    "diy",
                    "coupons",
                    "articles",
                    "article-detail",
                    "pickup-stores",
                    "promotion-hub",
                    "promotion-rule",
                    "seckill",
                    "seckill-detail",
                    "combination",
                    "combination-detail",
                    "combination-records",
                    "bargain",
                    "bargain-detail",
                    "bargain-records",
                    "point-mall",
                    "point-mall-detail",
                    "member-addresses",
                    "member-benefits",
                    "favorites",
                    "browse-history",
                    "order-list",
                    "after-sale-list",
                    "member-wallet",
                    "kefu",
                    "brokerage");
    private static final Pattern MINIAPP_LINK =
            Pattern.compile("^/pages/([a-z-]+)/index(\\?[^#]*)?$");
    private static final Pattern PUBLISHED_HTTPS =
            Pattern.compile("^https://[a-zA-Z0-9.-]+(?::[0-9]{1,5})?(?:[/?#].*)?$");

    private DiyPropertyValidator() {}

    public static String template(String value) {
        object(value);
        return value;
    }

    public static String draftPage(String value) {
        return page(value, false);
    }

    public static String publishPage(String value) {
        return page(value, true);
    }

    private static String page(String value, boolean publish) {
        var root = object(value);
        // 兼容旧页面的空属性及只有全局样式的配置。
        if (!root.containsKey("components")) {
            return value;
        }
        require(root.get("components") instanceof List<?>, "装修页面属性必须包含组件数组");
        var components = (List<?>) root.get("components");
        require(components.size() <= 100, "装修页面最多100个组件");
        var keys = new HashSet<String>();
        for (int index = 0; index < components.size(); index++) {
            String label = "第" + (index + 1) + "个组件";
            var row = object(components.get(index), label);
            require(row.get("id") instanceof String type && !type.isBlank(), label + "类型不合法");
            String type = (String) row.get("id");
            if (row.containsKey("key")) {
                require(
                        row.get("key") instanceof String key && !key.isBlank() && keys.add(key),
                        label + "标识不合法或重复");
            }
            var property = object(row.get("property"), label + "属性");
            if (!BASIC_COMPONENTS.contains(type) && !REFERENCE_COMPONENTS.contains(type)) {
                require(!publish, label + "存在未知组件类型：" + type);
                continue;
            }
            switch (type) {
                case "Carousel" ->
                        items(
                                property,
                                "items",
                                label + "轮播项",
                                publish,
                                item -> {
                                    if ("video".equals(item.get("type"))) {
                                        require(!publish, label + "旧视频轮播暂不支持发布");
                                        return;
                                    }
                                    text(item.get("type"), label + "轮播项类型", false, publish);
                                    url(item.get("imgUrl"), label + "轮播图片", true, true, publish);
                                    url(item.get("url"), label + "轮播跳转链接", false, false, publish);
                                });
                case "ImageBar" -> {
                    url(property.get("imgUrl"), label + "图片地址", true, true, publish);
                    url(property.get("url"), label + "跳转链接", false, false, publish);
                }
                case "TitleBar" -> {
                    text(property.get("title"), label + "标题", true, publish);
                    text(property.get("description"), label + "副标题", false, publish);
                }
                case "NoticeBar" ->
                        items(
                                property,
                                "contents",
                                label + "公告",
                                publish,
                                item -> {
                                    text(item.get("text"), label + "公告文字", true, publish);
                                    url(item.get("url"), label + "公告跳转链接", false, false, publish);
                                });
                case "MenuGrid" ->
                        items(
                                property,
                                "list",
                                label + "导航项",
                                publish,
                                item -> {
                                    text(item.get("title"), label + "导航标题", true, publish);
                                    url(item.get("iconUrl"), label + "导航图标", true, false, publish);
                                    url(item.get("url"), label + "导航跳转链接", false, true, publish);
                                });
                case "Divider" -> {
                    // 现有分隔线属性保持原样。
                }
                default -> references(property, label, publish);
            }
        }
        return value;
    }

    private static Map<?, ?> object(String value) {
        require(value != null && !value.isBlank() && value.length() <= 60000, "装修属性不能为空且不超过60000字");
        require(JSON.isValidObject(value), "装修属性必须是合法JSON对象");
        Object parsed;
        try {
            parsed =
                    JSON.parse(
                            value,
                            JSONReader.Feature.DisableSingleQuote,
                            JSONReader.Feature.ErrorOnDuplicateKeys,
                            JSONReader.Feature.DisableReferenceDetect);
        } catch (RuntimeException exception) {
            throw new ServiceException("装修属性必须是合法JSON对象", 400);
        }
        return object(parsed, "装修属性");
    }

    private static Map<?, ?> object(Object value, String label) {
        require(value instanceof Map<?, ?>, label + "必须为JSON对象");
        return (Map<?, ?>) value;
    }

    private static void text(Object value, String label, boolean required, boolean publish) {
        if (value == null || "".equals(value)) {
            require(!required || !publish, "请填写" + label);
            return;
        }
        require(value instanceof String, label + "必须为文本");
        require(((String) value).length() <= 500, label + "不能超过500字");
        if (required && publish) {
            require(!((String) value).isBlank(), "请填写" + label);
        }
    }

    private static void url(
            Object value, String label, boolean image, boolean required, boolean publish) {
        if (value == null || "".equals(value)) {
            require(!required || !publish, "请填写" + label);
            return;
        }
        require(value instanceof String, label + "必须为文本");
        String address = (String) value;
        require(address.length() <= 2048, label + "不能超过2048字");
        require(safeHttp(address) || (!image && safeMiniappLink(address)), label + "不是合法安全地址");
        if (publish) {
            require(
                    publishedHttps(address) || (!image && publishedMiniappLink(address)),
                    label + "发布时必须为HTTPS或受支持的小程序页面");
        }
    }

    private static boolean unsafeChars(String value) {
        return value.codePoints()
                .anyMatch(
                        cp ->
                                cp == '\\'
                                        || Character.isWhitespace(cp)
                                        || Character.isSpaceChar(cp)
                                        || Character.isISOControl(cp));
    }

    private static boolean safeHttp(String value) {
        if (unsafeChars(value) || !value.matches("(?i)^https?://.+")) {
            return false;
        }
        try {
            var uri = URI.create(value);
            var url = uri.toURL();
            return url.getHost() != null
                    && !url.getHost().isBlank()
                    && url.getUserInfo() == null
                    && url.getPort() >= -1
                    && url.getPort() <= 65535;
        } catch (Exception exception) {
            return false;
        }
    }

    private static boolean publishedHttps(String value) {
        return PUBLISHED_HTTPS.matcher(value).matches()
                && safeHttp(value)
                && URI.create(value).getHost() != null;
    }

    private static boolean publishedMiniappLink(String value) {
        var match = MINIAPP_LINK.matcher(value);
        if (!match.matches()
                || !ALLOWED_PAGES.contains(match.group(1))
                || !safeMiniappLink(value)) {
            return false;
        }
        try {
            if (match.group(2) == null) {
                return true;
            }
            String query =
                    URLDecoder.decode(match.group(2).replace("+", "%2B"), StandardCharsets.UTF_8);
            return query.codePoints()
                    .noneMatch(cp -> cp == '\\' || cp == 0xfffd || Character.isISOControl(cp));
        } catch (IllegalArgumentException exception) {
            return false;
        }
    }

    private static boolean safeMiniappLink(String value) {
        if (!value.startsWith("/pages/") || unsafeChars(value)) {
            return false;
        }
        try {
            String rawPath = value.split("[?#]", 2)[0];
            String path = URLDecoder.decode(rawPath.replace("+", "%2B"), StandardCharsets.UTF_8);
            if (unsafeChars(path) || path.indexOf(0xfffd) >= 0 || path.contains("//")) {
                return false;
            }
            var segments = path.split("/", -1);
            if (segments.length < 3 || !"pages".equals(segments[1])) {
                return false;
            }
            for (int index = 2; index < segments.length; index++) {
                if (segments[index].isEmpty()
                        || ".".equals(segments[index])
                        || "..".equals(segments[index])) {
                    return false;
                }
            }
            return true;
        } catch (IllegalArgumentException exception) {
            return false;
        }
    }

    private static void items(
            Map<?, ?> property,
            String key,
            String label,
            boolean publish,
            Consumer<Map<?, ?>> each) {
        var value = property.get(key);
        if (value == null || (value instanceof List<?> list && list.isEmpty())) {
            require(!publish, "请添加" + label);
            return;
        }
        require(value instanceof List<?>, label + "必须为数组");
        require(((List<?>) value).size() <= 100, label + "最多100项");
        for (var item : (List<?>) value) {
            each.accept(object(item, label + "条目"));
        }
    }

    private static void references(Map<?, ?> property, String label, boolean publish) {
        var value = property.get("ids");
        if (value == null || (value instanceof List<?> list && list.isEmpty())) {
            require(!publish, label + "请选择数据");
            return;
        }
        require(value instanceof List<?>, label + "的ids必须为编号数组");
        var values = (List<?>) value;
        require(values.size() <= 20, label + "最多20个数据编号");
        var ids = new HashSet<Long>();
        for (var raw : values) {
            require(
                    raw instanceof String id && id.matches("[1-9][0-9]{0,18}"),
                    label + "的ids必须为正整数编号字符串");
            try {
                require(ids.add(Long.parseLong((String) raw)), label + "的ids不能重复");
            } catch (NumberFormatException exception) {
                throw new ServiceException(label + "的ids超出Long范围", 400);
            }
        }
    }

    private static void require(boolean condition, String message) {
        if (!condition) {
            throw new ServiceException(message, 400);
        }
    }
}
