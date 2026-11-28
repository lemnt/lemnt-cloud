package com.lemnt.member.application.user.qry;

import java.io.Serializable;

/**
 * 社交账号绑定查询。
 *
 * @param memberId 会员编号
 * @param socialType 社交类型编码
 */
public record SocialUserQry(Long memberId, String socialType) implements Serializable {}
