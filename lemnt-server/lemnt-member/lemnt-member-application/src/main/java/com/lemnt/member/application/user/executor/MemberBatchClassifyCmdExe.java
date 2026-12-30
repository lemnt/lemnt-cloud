package com.lemnt.member.application.user.executor;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.member.application.user.cmd.BatchGroupAssignCmd;
import com.lemnt.member.application.user.cmd.BatchTagsAppendCmd;
import com.lemnt.member.domain.shared.model.MemberRules;
import com.lemnt.member.domain.user.gateway.*;
import com.lemnt.member.domain.user.model.Member;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

/** 限定本次明确选中的会员；不是对整组筛选结果执行操作。 */
@Component
@RequiredArgsConstructor
public class MemberBatchClassifyCmdExe {
    private final MemberUserGateway users;
    private final MemberGroupGateway groups;
    private final MemberTagGateway tags;
    private final MemberTagLinkGateway links;

    private static List<Long> ordered(List<Long> ids, int cap) {
        if (ids == null
                || ids.isEmpty()
                || ids.size() > cap
                || ids.stream().distinct().count() != ids.size())
            throw new ServiceException("批量选择为空、重复或超出上限", 400);
        return ids.stream().map(MemberRules::id).sorted().toList();
    }

    private List<Member> lockMembers(List<Long> ids) {
        // 会员写入都锁同一主行；批次之间按确定的顺序获取全部锁。
        return ids.stream()
                .map(
                        id -> {
                            var member = users.lockById(id);
                            if (member == null) throw new ServiceException("所选会员不存在，请刷新后重选", 409);
                            return member;
                        })
                .toList();
    }

    @Transactional(rollbackFor = Exception.class)
    public boolean execute(BatchGroupAssignCmd cmd) {
        var selected = cmd.members();
        if (selected == null || selected.stream().anyMatch(Objects::isNull))
            throw new ServiceException("会员选择不合法", 400);
        var ids =
                ordered(selected.stream().map(BatchGroupAssignCmd.Selected::memberId).toList(), 20);
        var snapshots =
                selected.stream()
                        .collect(
                                Collectors.toMap(
                                        BatchGroupAssignCmd.Selected::memberId,
                                        Function.identity()));
        var group = groups.lockGroup(MemberRules.id(cmd.groupId()));
        if (group == null || !Integer.valueOf(1).equals(group.status()))
            throw new ServiceException("目标分组不存在或已停用", 409);
        var members = lockMembers(ids);
        for (var member : members) {
            if (!Objects.equals(member.groupId(), snapshots.get(member.id()).expectedGroupId()))
                throw new ServiceException("会员原分组已变化，请刷新后重选", 409);
        }
        for (var member : members)
            if (!Objects.equals(member.groupId(), group.id()))
                users.assignGroup(member.id(), group.id());
        return true;
    }

    @Transactional(rollbackFor = Exception.class)
    public boolean execute(BatchTagsAppendCmd cmd) {
        var ids = ordered(cmd.memberIds(), 20);
        var tagIds = ordered(cmd.tagIds(), 10);
        for (var id : tagIds)
            if (tags.lockTag(id) == null) throw new ServiceException("标签不存在，请刷新后重选", 409);
        lockMembers(ids);
        var existing = links.memberTagsBatch(ids);
        for (var id : ids) {
            var old = existing.getOrDefault(id, List.of());
            var extra = tagIds.stream().filter(tag -> !old.contains(tag)).toList();
            if (old.size() + extra.size() > 100)
                throw new ServiceException("单个会员最多可绑定100个标签，本次未保存", 409);
            links.appendTags(id, extra);
        }
        return true;
    }
}
