package com.lemnt.member.application.user.executor;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.member.application.user.cmd.SocialUnbindCmd;
import com.lemnt.member.domain.user.gateway.SocialUserGateway;
import com.lemnt.member.domain.user.model.SocialType;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * 解除会员社交账号绑定。
 */
@Component
@RequiredArgsConstructor
public class SocialUnbindCmdExe {

    private final SocialUserGateway socialUserGateway;

    /**
     * 按类型解绑；未绑定时返回 false，不视为异常。
     *
     * @param cmd 解绑命令
     * @return 是否确实删除了一条绑定
     */
    public Boolean execute(SocialUnbindCmd cmd) {
        if (cmd == null || cmd.memberId() == null || cmd.memberId() <= 0) {
            throw new ServiceException("会员未登录", 401);
        }
        return socialUserGateway.unbind(cmd.memberId(), SocialType.from(cmd.socialType()));
    }
}
