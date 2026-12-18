package com.lemnt.member.application.user.executor;

import com.lemnt.member.application.user.cmd.GroupAssignCmd;
import com.lemnt.member.application.user.service.MemberUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 分组分配命令执行器。
 */
@Component
@RequiredArgsConstructor
public class MemberGroupAssignCmdExe {

    private final MemberUserService memberUserService;

    /**
     * 执行分组分配命令。
     */
    public Boolean execute(GroupAssignCmd cmd) {
        return memberUserService.assignGroup(cmd.memberId(), cmd.groupId());
    }
}
