package com.lemnt.promotion.adapter.app.promotion;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.utils.SecurityUtils;
import com.lemnt.promotion.adapter.app.promotion.converter.AppCombinationConverter;
import com.lemnt.promotion.adapter.app.promotion.res.*;
import com.lemnt.promotion.application.promotion.executor.*;
import com.lemnt.promotion.application.promotion.qry.CombinationRecordPageQry;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 小程序拼团展示入口。
 */
@Tag(name = "小程序拼团")
@RestController
@RequestMapping("/mall/app/combination")
@RequiredArgsConstructor
public class AppCombinationController {
    private final CombinationAppPageQueryExe page;
    private final CombinationAppDetailQueryExe detail;
    private final CombinationHeadListQueryExe heads;
    private final CombinationRecordPageQueryExe records;
    private final CombinationRecordDetailQueryExe recordDetail;
    private final CombinationSummaryQueryExe summary;
    private final CombinationSuccessCountQueryExe successCount;

    @GetMapping("/activities")
    @Operation(summary = "拼团活动分页")
    public R<AppCombinationActivityRes> activities(
            @RequestParam(defaultValue = "1") Integer pageNum,
            @RequestParam(defaultValue = "20") Integer pageSize) {
        var result = page.execute(pageNum, pageSize);
        return R.page(
                result.getRecords().stream().map(AppCombinationConverter::activity).toList(),
                result.getTotal());
    }

    @GetMapping("/activities/{id}")
    @Operation(summary = "拼团活动详情")
    public R<AppCombinationDetailRes> activity(@PathVariable Long id) {
        return R.ok(AppCombinationConverter.detail(detail.execute(id), successCount.execute(id)));
    }

    @GetMapping("/activities/{id}/heads")
    @Operation(summary = "可参与的团长记录")
    public R<List<AppCombinationRecordRes>> heads(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") Integer status,
            @RequestParam(defaultValue = "20") Integer count) {
        return R.ok(
                heads.execute(id, status, count).stream()
                        .map(AppCombinationConverter::record)
                        .toList());
    }

    @GetMapping("/records")
    @Operation(summary = "我的拼团记录分页")
    public R<AppCombinationRecordRes> records(
            @RequestParam(required = false) Long activityId,
            @RequestParam(required = false) Integer status,
            @RequestParam(defaultValue = "1") Integer pageNum,
            @RequestParam(defaultValue = "20") Integer pageSize) {
        Long memberId = SecurityUtils.getUserId();
        var result =
                records.execute(
                        new CombinationRecordPageQry(
                                memberId,
                                activityId,
                                status,
                                null,
                                pageNum,
                                pageSize));
        return R.page(
                result.getRecords().stream().map(row -> AppCombinationConverter.ownRecord(row, memberId)).toList(),
                result.getTotal());
    }

    @GetMapping("/records/{id}")
    @Operation(summary = "拼团记录详情")
    public R<AppCombinationRecordDetailRes> record(@PathVariable Long id) {
        return R.ok(
                AppCombinationConverter.recordDetail(
                        recordDetail.execute(id, SecurityUtils.getUserId())));
    }

    @GetMapping("/summary")
    @Operation(summary = "拼团概要")
    public R<AppCombinationSummaryRes> summary() {
        return R.ok(AppCombinationConverter.summary(summary.execute()));
    }
}
