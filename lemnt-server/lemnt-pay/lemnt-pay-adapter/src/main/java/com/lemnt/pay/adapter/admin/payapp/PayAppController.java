package com.lemnt.pay.adapter.admin.payapp;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.pay.adapter.admin.payapp.converter.PayConfigReqConverter;
import com.lemnt.pay.adapter.admin.payapp.converter.PayConfigResConverter;
import com.lemnt.pay.adapter.admin.payapp.req.PayAppCreateReq;
import com.lemnt.pay.adapter.admin.payapp.req.PayAppPageReq;
import com.lemnt.pay.adapter.admin.payapp.req.PayAppStatusUpdateReq;
import com.lemnt.pay.adapter.admin.payapp.req.PayAppUpdateReq;
import com.lemnt.pay.adapter.admin.payapp.res.PayAppRes;
import com.lemnt.pay.application.payment.executor.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/**
 * 支付应用管理接口。
 */
@Tag(name = "支付应用管理")
@RestController
@RequestMapping("/trade/admin/pay-apps")
@RequiredArgsConstructor
public class PayAppController {
    private final PayAppCreateCmdExe create;
    private final PayAppUpdateCmdExe update;
    private final PayAppStatusUpdateCmdExe updateStatus;
    private final PayAppDeleteCmdExe delete;
    private final PayAppDetailQueryExe detail;
    private final PayAppPageQueryExe page;

    /**
     * 新增支付应用。
     */
    @PostMapping
    @Operation(summary = "新增支付应用")
    @RequiresPermissions("trade:pay-app:create")
    public R<Long> create(@Valid @RequestBody PayAppCreateReq req) {
        return R.ok(create.execute(PayConfigReqConverter.payAppCreate(req)).id());
    }

    /**
     * 修改支付应用，应用标识不可修改。
     */
    @PutMapping("/{id}")
    @Operation(summary = "修改支付应用")
    @RequiresPermissions("trade:pay-app:update")
    public R<Boolean> update(@PathVariable Long id, @Valid @RequestBody PayAppUpdateReq req) {
        return R.ok(update.execute(PayConfigReqConverter.payAppUpdate(id, req)));
    }

    /**
     * 启用或停用支付应用。
     */
    @PutMapping("/{id}/status")
    @Operation(summary = "支付应用状态")
    @RequiresPermissions("trade:pay-app:update")
    public R<Boolean> updateStatus(
            @PathVariable Long id, @Valid @RequestBody PayAppStatusUpdateReq req) {
        return R.ok(updateStatus.execute(id, req.status()));
    }

    /**
     * 删除支付应用，仍有渠道配置时拒绝。
     */
    @DeleteMapping("/{id}")
    @Operation(summary = "删除支付应用")
    @RequiresPermissions("trade:pay-app:remove")
    public R<Boolean> delete(@PathVariable Long id) {
        return R.ok(delete.execute(id));
    }

    /**
     * 支付应用详情。
     */
    @GetMapping("/{id}")
    @Operation(summary = "支付应用详情")
    @RequiresPermissions("trade:pay-app:query")
    public R<PayAppRes> detail(@PathVariable Long id) {
        var value = detail.execute(id);
        return value == null ? R.fail("支付应用不存在") : R.ok(PayConfigResConverter.payApp(value));
    }

    /**
     * 支付应用分页。
     */
    @GetMapping
    @Operation(summary = "支付应用分页")
    @RequiresPermissions("trade:pay-app:list")
    public R<PayAppRes> page(@Valid @ModelAttribute PayAppPageReq req) {
        var value = page.execute(PayConfigReqConverter.payAppPage(req));
        return R.page(
                value.getRecords().stream().map(PayConfigResConverter::payApp).toList(),
                value.getTotal());
    }
}
