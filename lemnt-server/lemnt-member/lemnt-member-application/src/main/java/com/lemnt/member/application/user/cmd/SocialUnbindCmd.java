package com.lemnt.member.application.user.cmd;

import java.io.Serializable;

/**
 * 社交账号解绑命令。
 *
 * @param memberId 会员编号
 * @param socialType 社交类型编码
 */
public record SocialUnbindCmd(Long memberId, String socialType) implements Serializable {}
