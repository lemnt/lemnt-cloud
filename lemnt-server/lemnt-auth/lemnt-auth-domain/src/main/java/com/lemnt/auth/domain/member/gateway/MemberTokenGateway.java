package com.lemnt.auth.domain.member.gateway;

import com.lemnt.auth.domain.member.model.MemberToken;

/**
 * 会员会话生命周期边界，沿用后台公共令牌组件。
 */
public interface MemberTokenGateway {
    /**
     * 创建。
     */
    MemberToken create(
            Long memberId, String username, String nickName, String avatar, String clientIp);

    /**
     * 会员编号。
     */
    Long memberId(String accessToken);

    /**
     * 续期。
     */
    MemberToken refresh(String accessToken);

    /**
     * 退出。
     */
    void logout(String accessToken);

    /**
     * 撤销指定会员的全部登录会话。
     */
    void revokeMemberSessions(Long memberId);
}
