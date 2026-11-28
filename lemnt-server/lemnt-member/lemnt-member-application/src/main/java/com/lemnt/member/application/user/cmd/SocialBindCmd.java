package com.lemnt.member.application.user.cmd;

import java.io.Serializable;

/**
 * 社交账号绑定命令。
 *
 * @param memberId 会员编号，由登录上下文提供
 * @param socialType 社交类型编码
 * @param code 渠道一次性登录凭证
 */
public record SocialBindCmd(Long memberId, String socialType, String code)
        implements Serializable {}
