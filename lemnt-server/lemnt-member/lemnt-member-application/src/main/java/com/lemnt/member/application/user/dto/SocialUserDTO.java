package com.lemnt.member.application.user.dto;

import java.io.Serializable;

/**
 * 社交账号绑定输出。
 *
 * @param memberId 会员编号
 * @param socialType 社交类型编码
 * @param openId 社交平台用户标识
 * @param nickname 社交平台昵称
 * @param avatar 社交平台头像地址
 */
public record SocialUserDTO(
        Long memberId, String socialType, String openId, String nickname, String avatar)
        implements Serializable {}
