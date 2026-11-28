package com.lemnt.member.domain.user.gateway;

import com.lemnt.member.domain.user.model.SocialType;
import com.lemnt.member.domain.user.model.SocialUser;

/**
 * 会员社交账号绑定存储边界。
 *
 * <p>{@code member_social_user} 为联合主键 (member_id, social_type)，读写一律用完整条件，
 * 不按单列主键访问。
 */
public interface SocialUserGateway {

    /**
     * 查询指定类型的绑定，未绑定时返回 null。
     */
    SocialUser find(Long memberId, SocialType type);

    /**
     * 查询指定类型绑定的 openid，未绑定时返回 null。
     */
    String findOpenId(Long memberId, SocialType type);

    /**
     * 绑定或覆盖会员在指定类型下的社交账号；同一 openid 已绑定其他会员时明确失败，避免串号支付。
     */
    void bind(SocialUser value);

    /**
     * 解除指定类型绑定，返回是否确实删除了一条绑定。
     */
    boolean unbind(Long memberId, SocialType type);
}
