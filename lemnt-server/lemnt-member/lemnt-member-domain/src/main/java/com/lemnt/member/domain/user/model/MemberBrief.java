package com.lemnt.member.domain.user.model;

/** 后台关联列表所需的最小会员资料，不返回联系方式及凭证。 */
public record MemberBrief(Long id, String nickname, String avatar) {}
