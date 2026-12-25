package com.lemnt.promotion.adapter.admin.coupon;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.common.security.utils.SecurityUtils;
import com.lemnt.promotion.adapter.admin.coupon.converter.CouponResConverter;
import com.lemnt.promotion.adapter.admin.coupon.req.CouponBatchIssueReq;
import com.lemnt.promotion.adapter.admin.coupon.res.CouponBatchIssuePreviewRes;
import com.lemnt.promotion.adapter.admin.coupon.res.CouponBatchIssueRes;
import com.lemnt.promotion.application.coupon.cmd.CouponBatchIssueCmd;
import com.lemnt.promotion.application.coupon.executor.CouponBatchIssueCmdExe;
import com.lemnt.promotion.application.coupon.executor.CouponBatchIssuePreviewQueryExe;
import com.lemnt.promotion.application.coupon.executor.CouponBatchIssueQueryExe;
import com.lemnt.promotion.application.coupon.qry.CouponBatchIssueQry;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;

import jakarta.validation.Valid;

@Tag(name = "后台批量发券")
@RestController
@RequestMapping("/mall/admin/coupon-issuances")
@RequiredArgsConstructor
public class CouponBatchIssueController {
    private final CouponBatchIssueCmdExe issue;
    private final CouponBatchIssueQueryExe query;
    private final CouponBatchIssuePreviewQueryExe preview;

    @GetMapping("/preview/{templateId}")
    @Operation(summary = "实时核对模板规则，不占用名额")
    @RequiresPermissions({"mall:coupon:issue", "mall:coupon-template:list"})
    public R<CouponBatchIssuePreviewRes> preview(@PathVariable Long templateId) {
        var result = preview.execute(templateId);
        return R.ok(
                new CouponBatchIssuePreviewRes(
                        CouponResConverter.couponTemplateToMallCouponTemplateTemplatesRes(
                                result.template()),
                        result.templateRuleHash()));
    }

    @PostMapping
    @Operation(summary = "逐会员事务发券，同一操作员同一批次仅执行未确认目标")
    @RequiresPermissions("mall:coupon:issue")
    public R<CouponBatchIssueRes> issue(@Valid @RequestBody CouponBatchIssueReq req) {
        return R.ok(
                CouponBatchIssueRes.from(
                        issue.execute(
                                new CouponBatchIssueCmd(
                                        SecurityUtils.getUserId(),
                                        req.requestNo(),
                                        req.templateId(),
                                        req.templateRuleHash(),
                                        req.memberIds(),
                                        req.quantity()))));
    }

    @GetMapping("/{requestNo}")
    @Operation(summary = "查询本人批次已提交结果，用于未知状态核验")
    @RequiresPermissions("mall:coupon:issue")
    public R<CouponBatchIssueRes> result(@PathVariable String requestNo) {
        return R.ok(
                CouponBatchIssueRes.from(
                        query.execute(
                                new CouponBatchIssueQry(SecurityUtils.getUserId(), requestNo))));
    }
}
