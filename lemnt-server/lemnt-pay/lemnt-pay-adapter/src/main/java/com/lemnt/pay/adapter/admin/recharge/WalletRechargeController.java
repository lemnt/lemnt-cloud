package com.lemnt.pay.adapter.admin.recharge;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.pay.adapter.admin.recharge.converter.RechargeResConverter;
import com.lemnt.pay.adapter.admin.recharge.req.WalletRechargeConfirmReq;
import com.lemnt.pay.adapter.admin.recharge.req.WalletRechargePageReq;
import com.lemnt.pay.adapter.admin.recharge.res.WalletRechargeRes;
import com.lemnt.pay.adapter.admin.recharge.res.WalletRechargeSummaryRes;
import com.lemnt.pay.application.payment.executor.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/**
 * 后台充值单管理，兼容历史人工充值，在线充值由渠道结果确认。
 */
@Tag(name = "充值单")
@RestController
@RequestMapping("/trade/admin/wallet-recharges")
@RequiredArgsConstructor
public class WalletRechargeController {
    private final WalletRechargePageQueryExe page;
    private final WalletRechargeDetailQueryExe detail;
    private final WalletRechargeConfirmCmdExe confirm;
    private final WalletRechargeRefundCmdExe refund;
    private final WalletRechargeSummaryQueryExe summary;

    @GetMapping("/summary")
    @Operation(summary = "累计充值实付金额")
    @RequiresPermissions("trade:wallet-recharge:list")
    public R<WalletRechargeSummaryRes> summary() {
        return R.ok(new WalletRechargeSummaryRes(summary.execute()));
    }

    @GetMapping
    @Operation(summary = "充值单分页")
    @RequiresPermissions("trade:wallet-recharge:list")
    public R<WalletRechargeRes> page(@Valid @ModelAttribute WalletRechargePageReq req) {
        var value = page.execute(RechargeResConverter.rechargePage(req));
        return R.page(
                value.getRecords().stream().map(RechargeResConverter::recharge).toList(),
                value.getTotal());
    }

    @GetMapping("/{rechargeNo}")
    @Operation(summary = "充值单详情")
    @RequiresPermissions("trade:wallet-recharge:query")
    public R<WalletRechargeRes> detail(@PathVariable String rechargeNo) {
        var value = detail.execute(rechargeNo);
        return value == null ? R.fail("充值单不存在") : R.ok(RechargeResConverter.recharge(value));
    }

    @PostMapping("/{rechargeNo}/confirm")
    @Operation(summary = "确认充值到账")
    @RequiresPermissions("trade:wallet-recharge:confirm")
    public R<WalletRechargeRes> confirm(
            @PathVariable String rechargeNo, @Valid @RequestBody WalletRechargeConfirmReq req) {
        return R.ok(RechargeResConverter.recharge(confirm.execute(rechargeNo, req.channelCode())));
    }

    @PostMapping("/{rechargeNo}/refund")
    @Operation(summary = "充值退款")
    @RequiresPermissions("trade:wallet-recharge:refund")
    public R<WalletRechargeRes> refund(@PathVariable String rechargeNo) {
        return R.ok(RechargeResConverter.recharge(refund.execute(rechargeNo)));
    }
}
