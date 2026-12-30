package com.lemnt.member.application.user.cmd;

import java.util.List;

public record BatchGroupAssignCmd(Long groupId, List<Selected> members) {
    public record Selected(Long memberId, Long expectedGroupId) {}
}
