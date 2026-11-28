package com.lemnt.member.application.user.executor;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.member.application.user.cmd.SocialBindCmd;
import com.lemnt.member.domain.user.gateway.SocialUserGateway;
import com.lemnt.member.domain.user.gateway.WechatLoginGateway;
import com.lemnt.member.domain.user.model.SocialType;
import com.lemnt.member.domain.user.model.SocialUser;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * 绑定会员社交账号。
 *
 * <p>当前只有微信小程序具备一次性凭证换 openid 的通道，公众号网页授权未接入，因此
 * {@code wechat_mp} 明确拒绝而不是静默落一条空绑定；接入时在此补渠道分支即可。
 */
@Component
@RequiredArgsConstructor
public class SocialBindCmdExe {

    private static final int MAX_CODE_LENGTH = 128;

    private final WechatLoginGateway wechatLoginGateway;
    private final SocialUserGateway socialUserGateway;

    /**
     * 用一次性凭证换取渠道标识并绑定到当前会员。
     *
     * @param cmd 绑定命令
     * @return 是否绑定成功
     */
    public Boolean execute(SocialBindCmd cmd) {
        if (cmd == null || cmd.memberId() == null || cmd.memberId() <= 0) {
            throw new ServiceException("会员未登录", 401);
        }
        if (cmd.code() == null || cmd.code().isBlank() || cmd.code().length() > MAX_CODE_LENGTH) {
            throw new ServiceException("社交登录凭证不合法", 400);
        }
        SocialType type = SocialType.from(cmd.socialType());
        if (type != SocialType.WECHAT_MINI) {
            throw new ServiceException("该社交类型暂未接入", 400);
        }
        String openId = wechatLoginGateway.exchangeOpenId(cmd.code());
        socialUserGateway.bind(SocialUser.of(cmd.memberId(), type, openId));
        return true;
    }
}
