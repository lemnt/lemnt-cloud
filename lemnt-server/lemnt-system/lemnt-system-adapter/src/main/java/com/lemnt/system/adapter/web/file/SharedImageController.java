package com.lemnt.system.adapter.web.file;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.common.security.annotation.Logical;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.common.security.utils.SecurityUtils;
import com.lemnt.system.adapter.web.file.converter.SharedImageResConverter;
import com.lemnt.system.adapter.web.file.req.FileUploadReq;
import com.lemnt.system.adapter.web.file.req.SharedImagePageReq;
import com.lemnt.system.adapter.web.file.res.SharedImageRes;
import com.lemnt.system.application.file.cmd.SharedImageArchiveCmd;
import com.lemnt.system.application.file.cmd.SharedImageUploadCmd;
import com.lemnt.system.application.file.executor.SharedImageArchiveCmdExe;
import com.lemnt.system.application.file.executor.SharedImageDetailQueryExe;
import com.lemnt.system.application.file.executor.SharedImagePageQueryExe;
import com.lemnt.system.application.file.executor.SharedImageUploadCmdExe;
import com.lemnt.system.application.file.qry.SharedImageDetailQry;
import com.lemnt.system.application.file.qry.SharedImagePageQry;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.*;

import java.io.IOException;

@Tag(name = "商城共享素材")
@RestController
@RequestMapping("/files/commerce-images")
@RequiredArgsConstructor
public class SharedImageController {
    private final SharedImageUploadCmdExe uploads;
    private final SharedImageArchiveCmdExe archives;
    private final SharedImagePageQueryExe pages;
    private final SharedImageDetailQueryExe details;

    @RequiresPermissions(
            value = {
                "mall:promotion:create",
                "mall:promotion:update",
                "product:spu:add",
                "product:spu:edit"
            },
            logical = Logical.OR)
    @Operation(summary = "显式上传到商城共享素材库")
    @PostMapping(consumes = "multipart/form-data")
    public R<SharedImageRes> upload(@Valid @ModelAttribute FileUploadReq req) throws IOException {
        var f = req.file();
        if (f == null || f.isEmpty() || f.getSize() > 5L * 1024 * 1024)
            throw new ServiceException("图片须在5 MiB以内", 400);
        try (var stream = f.getInputStream()) {
            return R.ok(
                    SharedImageResConverter.toRes(
                            uploads.execute(
                                    new SharedImageUploadCmd(
                                            SecurityUtils.getUserId(),
                                            f.getOriginalFilename(),
                                            stream))));
        }
    }

    @RequiresPermissions(
            value = {
                "mall:promotion:create",
                "mall:promotion:update",
                "product:spu:add",
                "product:spu:edit"
            },
            logical = Logical.OR)
    @Operation(summary = "查询共享素材或我的归档")
    @GetMapping
    public R<SharedImageRes> page(@Valid @ModelAttribute SharedImagePageReq q) {
        var r =
                pages.execute(
                        new SharedImagePageQry(
                                SecurityUtils.getUserId(),
                                q.archived(),
                                q.keyword(),
                                q.pageNum(),
                                q.pageSize()));
        return R.page(
                r.getRecords().stream().map(SharedImageResConverter::toRes).toList(), r.getTotal());
    }

    @RequiresPermissions(
            value = {
                "mall:promotion:create",
                "mall:promotion:update",
                "product:spu:add",
                "product:spu:edit"
            },
            logical = Logical.OR)
    @Operation(summary = "选择时再次确认素材可用")
    @GetMapping("/{id}")
    public R<SharedImageRes> select(@PathVariable long id) {
        return R.ok(
                SharedImageResConverter.toRes(
                        details.execute(new SharedImageDetailQry(SecurityUtils.getUserId(), id))));
    }

    @RequiresPermissions(
            value = {
                "mall:promotion:create",
                "mall:promotion:update",
                "product:spu:add",
                "product:spu:edit"
            },
            logical = Logical.OR)
    @Operation(summary = "仅归档自己上传的素材")
    @PutMapping("/{id}/archive")
    public R<Boolean> archive(@PathVariable long id) {
        return R.ok(
                archives.execute(new SharedImageArchiveCmd(SecurityUtils.getUserId(), id, false)));
    }

    @RequiresPermissions(
            value = {
                "mall:promotion:create",
                "mall:promotion:update",
                "product:spu:add",
                "product:spu:edit"
            },
            logical = Logical.OR)
    @Operation(summary = "恢复自己归档的素材")
    @PutMapping("/{id}/restore")
    public R<Boolean> restore(@PathVariable long id) {
        return R.ok(
                archives.execute(new SharedImageArchiveCmd(SecurityUtils.getUserId(), id, true)));
    }
}
