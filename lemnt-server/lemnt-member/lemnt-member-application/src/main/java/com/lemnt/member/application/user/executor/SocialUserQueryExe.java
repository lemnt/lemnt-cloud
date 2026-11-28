package com.lemnt.member.application.user.executor;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.member.application.user.dto.SocialUserDTO;
import com.lemnt.member.application.user.qry.SocialUserQry;
import com.lemnt.member.domain.user.gateway.SocialUserGateway;
import com.lemnt.member.domain.user.model.SocialType;
import com.lemnt.member.domain.user.model.SocialUser;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * 查询会员在指定社交类型下的绑定。
 */
@Component
@RequiredArgsConstructor
public class SocialUserQueryExe {

    private final SocialUserGateway socialUserGateway;

    /**
     * 未绑定时返回 null，由调用方决定前端展示。
     *
     * @param qry 查询条件
     * @return 绑定信息
     */
    public SocialUserDTO execute(SocialUserQry qry) {
        if (qry == null || qry.memberId() == null || qry.memberId() <= 0) {
            throw new ServiceException("会员未登录", 401);
        }
        SocialUser value =
                socialUserGateway.find(qry.memberId(), SocialType.from(qry.socialType()));
        return value == null
                ? null
                : new SocialUserDTO(
                        value.memberId(),
                        value.type().code(),
                        value.openId(),
                        value.nickname(),
                        value.avatar());
    }
}
