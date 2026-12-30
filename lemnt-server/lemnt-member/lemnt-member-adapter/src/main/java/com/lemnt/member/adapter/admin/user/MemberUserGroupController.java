package com.lemnt.member.adapter.admin.user;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.member.adapter.admin.user.converter.MemberUserReqConverter;
import com.lemnt.member.adapter.admin.user.req.BatchGroupAssignReq;
import com.lemnt.member.adapter.admin.user.req.GroupAssignReq;
import com.lemnt.member.application.user.executor.MemberBatchClassifyCmdExe;
import com.lemnt.member.application.user.executor.MemberGroupAssignCmdExe;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.*;

/**
 * 会员分组分配接口。
 */
@Tag(name = "会员分组分配")
@RestController
@RequestMapping("/member-users")
@RequiredArgsConstructor
public class MemberUserGroupController {

    private final MemberGroupAssignCmdExe memberGroupAssignCmdExe;
    private final MemberBatchClassifyCmdExe batchClassify;

    @PutMapping("/batch/group")
    @Operation(summary = "批量迁移会员分组")
    @RequiresPermissions({"member:user:query", "member:user:update", "member:group:query"})
    public R<Boolean> batchGroup(@Valid @RequestBody BatchGroupAssignReq req) {
        return R.ok(batchClassify.execute(MemberUserReqConverter.batchGroup(req)));
    }

    @PutMapping("/{id}/group")
    @Operation(summary = "分配或清空分组")
    @RequiresPermissions("member:user:update")
    public R<Boolean> group(@PathVariable Long id, @Valid @RequestBody GroupAssignReq req) {
        return R.ok(memberGroupAssignCmdExe.execute(MemberUserReqConverter.group(id, req)));
    }
}
