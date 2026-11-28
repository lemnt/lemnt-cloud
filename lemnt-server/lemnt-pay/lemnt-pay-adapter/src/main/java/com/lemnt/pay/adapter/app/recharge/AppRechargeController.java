package com.lemnt.pay.adapter.app.recharge;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.utils.SecurityUtils;
import com.lemnt.pay.adapter.app.payment.converter.MemberPaymentStatusConverter;
import com.lemnt.pay.adapter.app.payment.res.AppPaymentPrepayRes;
import com.lemnt.pay.adapter.app.recharge.req.AppRechargeCreateReq;
import com.lemnt.pay.adapter.app.recharge.req.AppRechargePageReq;
import com.lemnt.pay.adapter.web.recharge.converter.RechargeResConverter;
import com.lemnt.pay.adapter.web.recharge.res.RechargePackageRes;
import com.lemnt.pay.adapter.web.recharge.res.WalletRechargeRes;
import com.lemnt.pay.application.payment.cmd.WalletRechargeCreateCmd;
import com.lemnt.pay.application.payment.executor.MemberWalletRechargePageQueryExe;
import com.lemnt.pay.application.payment.executor.RechargePackageEnabledListQueryExe;
import com.lemnt.pay.application.payment.executor.WalletRechargeCreateCmdExe;
import com.lemnt.pay.application.payment.executor.WalletRechargePrepayCmdExe;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * App 充值套餐选择与本人充值单。
 */
@Tag(name = "本人充值")
@RestController
@RequestMapping("/trade/app")
@RequiredArgsConstructor
public class AppRechargeController {
    private final RechargePackageEnabledListQueryExe packages;
    private final WalletRechargeCreateCmdExe create;
    private final MemberWalletRechargePageQueryExe recharges;
    private final WalletRechargePrepayCmdExe prepay;

    /** 发起本人充值单微信支付。 */
    @PostMapping("/wallet/recharges/{rechargeNo}/payment")
    @Operation(summary = "发起本人充值单微信支付")
    public R<AppPaymentPrepayRes> prepay(
            @PathVariable String rechargeNo, @Valid @RequestBody RechargePaymentReq req) {
        return R.ok(
                MemberPaymentStatusConverter.prepay(
                        prepay.execute(SecurityUtils.getUserId(), rechargeNo, req.appKey())));
    }

    public record RechargePaymentReq(@NotBlank @Size(max = 64) String appKey) {}

    /**
     * 启用中的充值套餐。
     */
    @GetMapping("/recharge-packages")
    @Operation(summary = "充值套餐列表")
    public R<List<RechargePackageRes>> packages() {
        return R.ok(packages.execute().stream().map(RechargeResConverter::packageView).toList());
    }

    /**
     * 按套餐或自定义金额创建充值单，requestNo 幂等。
     */
    @PostMapping("/wallet/recharges")
    @Operation(summary = "创建充值单")
    public R<WalletRechargeRes> create(@Valid @RequestBody AppRechargeCreateReq req) {
        var cmd = new WalletRechargeCreateCmd(req.packageId(), req.amount(), req.requestNo());
        return R.ok(RechargeResConverter.recharge(create.execute(SecurityUtils.getUserId(), cmd)));
    }

    /**
     * 本人充值单分页。
     */
    @GetMapping("/wallet/recharges")
    @Operation(summary = "本人充值单分页")
    public R<WalletRechargeRes> recharges(@Valid @ModelAttribute AppRechargePageReq req) {
        var value =
                recharges.execute(
                        SecurityUtils.getUserId(),
                        req.status(),
                        req.pageNum() == null ? 1 : req.pageNum(),
                        req.pageSize() == null ? 10 : req.pageSize());
        return R.page(
                value.getRecords().stream().map(RechargeResConverter::recharge).toList(),
                value.getTotal());
    }
}
