package com.lemnt.member.adapter.admin.user;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.member.adapter.admin.user.converter.MemberUserReqConverter;
import com.lemnt.member.adapter.admin.user.req.BatchTagsAppendReq;
import com.lemnt.member.adapter.admin.user.req.TagsAssignReq;
import com.lemnt.member.application.user.executor.MemberBatchClassifyCmdExe;
import com.lemnt.member.application.user.executor.MemberTagIdListQueryExe;
import com.lemnt.member.application.user.executor.MemberTagsAssignCmdExe;
import com.lemnt.member.application.user.qry.MemberTagIdListQry;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 会员标签关联接口。
 */
@Tag(name = "会员标签关联")
@RestController
@RequestMapping("/member-users")
@RequiredArgsConstructor
public class MemberUserTagController {

    private final MemberTagsAssignCmdExe memberTagsAssignCmdExe;
    private final MemberTagIdListQueryExe memberTagIdListQueryExe;
    private final MemberBatchClassifyCmdExe batchClassify;

    @PutMapping("/batch/tags")
    @Operation(summary = "批量追加会员标签")
    @RequiresPermissions({"member:user:query", "member:user:update", "member:tag:query"})
    public R<Boolean> batchTags(@Valid @RequestBody BatchTagsAppendReq req) {
        return R.ok(batchClassify.execute(MemberUserReqConverter.batchTags(req)));
    }

    @GetMapping("/{id}/tags")
    @Operation(summary = "会员标签编号")
    @RequiresPermissions("member:user:query")
    public R<List<Long>> tags(@PathVariable Long id) {
        return R.ok(memberTagIdListQueryExe.execute(new MemberTagIdListQry(id)));
    }

    @PutMapping("/{id}/tags")
    @Operation(summary = "设置标签集合，空集合清空")
    @RequiresPermissions("member:user:update")
    public R<Boolean> tags(@PathVariable Long id, @Valid @RequestBody TagsAssignReq req) {
        return R.ok(memberTagsAssignCmdExe.execute(MemberUserReqConverter.tags(id, req)));
    }
}
