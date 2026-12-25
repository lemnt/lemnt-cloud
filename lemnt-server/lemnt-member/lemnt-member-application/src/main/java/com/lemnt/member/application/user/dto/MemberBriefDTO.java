package com.lemnt.member.application.user.dto;

import java.io.Serializable;

public record MemberBriefDTO(Long id, String nickname, String avatar) implements Serializable {}
