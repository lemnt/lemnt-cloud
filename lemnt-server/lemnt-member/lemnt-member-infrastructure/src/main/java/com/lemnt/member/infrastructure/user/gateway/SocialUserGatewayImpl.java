package com.lemnt.member.infrastructure.user.gateway;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.member.domain.user.gateway.SocialUserGateway;
import com.lemnt.member.domain.user.model.SocialType;
import com.lemnt.member.domain.user.model.SocialUser;
import com.lemnt.member.infrastructure.user.dataobject.SocialUserDO;
import com.lemnt.member.infrastructure.user.mapper.SocialUserMapper;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * member_social_user 按 (会员, 社交类型) 逐条存储，openid 在同一类型内全库唯一。
 */
@Component
@RequiredArgsConstructor
public class SocialUserGatewayImpl implements SocialUserGateway {

    private final SocialUserMapper socialUserMapper;

    @Override
    public SocialUser find(Long memberId, SocialType type) {
        if (memberId == null || type == null) {
            return null;
        }
        SocialUserDO row =
                socialUserMapper.selectOne(
                        Wrappers.<SocialUserDO>lambdaQuery()
                                .eq(SocialUserDO::getMemberId, memberId)
                                .eq(SocialUserDO::getSocialType, type.code()));
        return row == null ? null : toDomain(row);
    }

    @Override
    public String findOpenId(Long memberId, SocialType type) {
        SocialUser value = find(memberId, type);
        return value == null ? null : value.openId();
    }

    /**
     * 同一会员同一类型再次绑定覆盖原记录；同一类型下 openid 已属于其他会员时拒绝，避免串号支付。
     */
    @Override
    public void bind(SocialUser value) {
        if (value == null
                || value.memberId() == null
                || value.type() == null
                || value.openId() == null
                || value.openId().isBlank()) {
            throw new ServiceException("社交标识不合法", 400);
        }
        String type = value.type().code();
        SocialUserDO owner =
                socialUserMapper.selectOne(
                        Wrappers.<SocialUserDO>lambdaQuery()
                                .eq(SocialUserDO::getSocialType, type)
                                .eq(SocialUserDO::getOpenId, value.openId()));
        if (owner != null && !value.memberId().equals(owner.getMemberId())) {
            throw new ServiceException("该社交账号已绑定其他会员", 400);
        }

        SocialUserDO row =
                new SocialUserDO()
                        .setMemberId(value.memberId())
                        .setSocialType(type)
                        .setOpenId(value.openId())
                        .setNickname(value.nickname())
                        .setAvatar(value.avatar());
        long exists =
                socialUserMapper.selectCount(
                        Wrappers.<SocialUserDO>lambdaQuery()
                                .eq(SocialUserDO::getMemberId, value.memberId())
                                .eq(SocialUserDO::getSocialType, type));
        if (exists == 0) {
            socialUserMapper.insert(row);
        } else {
            socialUserMapper.update(
                    row,
                    Wrappers.<SocialUserDO>lambdaUpdate()
                            .eq(SocialUserDO::getMemberId, value.memberId())
                            .eq(SocialUserDO::getSocialType, type));
        }
    }

    @Override
    public boolean unbind(Long memberId, SocialType type) {
        if (memberId == null || type == null) {
            return false;
        }
        return socialUserMapper.delete(
                        Wrappers.<SocialUserDO>lambdaQuery()
                                .eq(SocialUserDO::getMemberId, memberId)
                                .eq(SocialUserDO::getSocialType, type.code()))
                == 1;
    }

    private SocialUser toDomain(SocialUserDO row) {
        return new SocialUser(
                row.getMemberId(),
                SocialType.from(row.getSocialType()),
                row.getOpenId(),
                row.getNickname(),
                row.getAvatar());
    }
}
