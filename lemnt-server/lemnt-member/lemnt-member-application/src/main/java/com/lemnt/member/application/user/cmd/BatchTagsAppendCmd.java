package com.lemnt.member.application.user.cmd;

import java.util.List;

public record BatchTagsAppendCmd(List<Long> memberIds, List<Long> tagIds) {}
