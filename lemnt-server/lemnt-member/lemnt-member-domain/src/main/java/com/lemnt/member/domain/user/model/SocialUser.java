package com.lemnt.member.domain.user.model;

/**
 * 会员社交账号绑定。
 *
 * <p>不可变值对象：同一会员同一类型只保留一条绑定，重复绑定按覆盖处理。
 *
 * @param memberId 会员编号
 * @param type 社交类型
 * @param openId 社交平台用户标识
 * @param nickname 社交平台昵称，渠道未返回时为空
 * @param avatar 社交平台头像地址，渠道未返回时为空
 */
public record SocialUser(
        Long memberId, SocialType type, String openId, String nickname, String avatar) {

    /**
     * 构造仅含标识的绑定，用于渠道只返回 openid 的登录场景。
     */
    public static SocialUser of(Long memberId, SocialType type, String openId) {
        return new SocialUser(memberId, type, openId, null, null);
    }
}
