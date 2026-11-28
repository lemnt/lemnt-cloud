package com.lemnt.member.domain.user.model;

/**
 * 会员社交类型。
 *
 * <p>与 {@code member_social_user.social_type} 取值一致；仅这两种渠道在当前认证边界内受支持，
 * 微信公众号与小程序的 openid 互不相通，因此按类型分别绑定。
 */
public enum SocialType {

    /**
     * 微信小程序。
     */
    WECHAT_MINI("wechat_mini"),

    /**
     * 微信公众号（含服务号网页授权）。
     */
    WECHAT_MP("wechat_mp");

    private final String code;

    SocialType(String code) {
        this.code = code;
    }

    public String code() {
        return code;
    }

    /**
     * 按编码解析社交类型，非法编码抛出参数异常，避免静默落库为未知类型。
     */
    public static SocialType from(String value) {
        if (value != null) {
            String normalized = value.strip().toLowerCase();
            for (SocialType type : values()) {
                if (type.code.equals(normalized)) {
                    return type;
                }
            }
        }
        throw new IllegalArgumentException("社交类型不合法");
    }
}
