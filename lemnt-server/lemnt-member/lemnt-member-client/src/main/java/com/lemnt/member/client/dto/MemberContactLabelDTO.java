package com.lemnt.member.client.dto;

/** 跨服务展示投影，不含资产和联系方式。 */
public record MemberContactLabelDTO(Long id, String nickname, String avatar)
        implements java.io.Serializable {}
