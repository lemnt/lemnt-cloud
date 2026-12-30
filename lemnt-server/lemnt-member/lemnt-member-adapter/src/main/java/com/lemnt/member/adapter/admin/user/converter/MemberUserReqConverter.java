package com.lemnt.member.adapter.admin.user.converter;

import com.lemnt.member.adapter.admin.user.req.*;
import com.lemnt.member.application.user.cmd.*;
import com.lemnt.member.application.user.qry.MemberPageQry;

/** 会员资料转换器。 */
public final class MemberUserReqConverter {

    private MemberUserReqConverter() {}

    public static BatchGroupAssignCmd batchGroup(BatchGroupAssignReq req) {
        return new BatchGroupAssignCmd(
                req.groupId(),
                req.members().stream()
                        .map(
                                v ->
                                        new BatchGroupAssignCmd.Selected(
                                                v.memberId(), v.expectedGroupId()))
                        .toList());
    }

    public static BatchTagsAppendCmd batchTags(BatchTagsAppendReq req) {
        return new BatchTagsAppendCmd(req.memberIds(), req.tagIds());
    }

    /** 资料。 */
    public static MemberUserUpdateCmd profile(Long id, MemberProfileUpdateReq r) {
        return new MemberUserUpdateCmd(
                id,
                r.nickname(),
                r.email(),
                r.avatar(),
                r.sex(),
                r.birthday(),
                r.status(),
                r.mark(),
                r.name(),
                r.areaId(),
                r.mobile());
    }

    /** 分组。 */
    public static GroupAssignCmd group(Long id, GroupAssignReq r) {
        return new GroupAssignCmd(id, r.groupId());
    }

    /** 查询标签。 */
    public static TagsAssignCmd tags(Long id, TagsAssignReq r) {
        return new TagsAssignCmd(id, r.tagIds(), r.expectedTagIds());
    }

    /** 分组。 */
    public static GroupSaveCmd group(Long id, MemberGroupCreateReq r) {
        return new GroupSaveCmd(id, r.name(), r.remark(), r.status());
    }

    /** 分组。 */
    public static GroupSaveCmd group(Long id, MemberGroupUpdateReq r) {
        return new GroupSaveCmd(id, r.name(), r.remark(), r.status());
    }

    /** 查询会员资料。 */
    public static MemberPageQry profiles(MemberUserPageReq r) {
        return new MemberPageQry(
                r.mobile(),
                r.email(),
                r.nickname(),
                r.levelId(),
                r.groupId(),
                r.tagIds(),
                r.loginStartTime(),
                r.loginEndTime(),
                r.createStartTime(),
                r.createEndTime(),
                r.memberId(),
                r.sex(),
                r.status(),
                r.pageNum() == null ? 1 : r.pageNum(),
                r.pageSize() == null ? 20 : r.pageSize());
    }

    /** 标签。 */
    public static TagSaveCmd tag(Long id, MemberTagCreateReq r) {
        return new TagSaveCmd(id, r.name(), r.remark());
    }

    /** 标签。 */
    public static TagSaveCmd tag(Long id, MemberTagUpdateReq r) {
        return new TagSaveCmd(id, r.name(), r.remark());
    }
}
