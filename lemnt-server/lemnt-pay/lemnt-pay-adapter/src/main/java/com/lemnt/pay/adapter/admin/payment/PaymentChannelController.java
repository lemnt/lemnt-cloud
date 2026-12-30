package com.lemnt.pay.adapter.admin.payment;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.pay.adapter.admin.payment.converter.PaymentChannelResConverter;
import com.lemnt.pay.adapter.admin.payment.res.PaymentChannelRes;
import com.lemnt.pay.application.payment.executor.PaymentChannelListQueryExe;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.lemnt.common.security.annotation.Logical;
import org.springframework.beans.factory.annotation.Value;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 后台支付配置展示接口。
 */
@Tag(name = "支付配置")
@RestController
@RequestMapping("/trade/admin/payment-channels")
@RequiredArgsConstructor
public class PaymentChannelController {
    private final PaymentChannelListQueryExe query;

    @Value("${payment.sandbox.enabled:false}")
    private boolean sandbox;

    /**
     * 展示支持的支付渠道，不包含商户密钥或接入状态。
     */
    @GetMapping
    @Operation(summary = "查询支持的支付渠道")
    @RequiresPermissions(value = {"trade:payment-channel:list", "trade:pay-channel:list"}, logical = Logical.OR)
    public R<List<PaymentChannelRes>> list() {
        return R.ok(query.execute().stream().map(value -> PaymentChannelResConverter.toRes(value, sandbox)).toList());
    }
}
