package com.lemnt.pay.adapter.admin.payment;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.pay.adapter.admin.payment.converter.PaymentStatisticsResConverter;
import com.lemnt.pay.adapter.admin.payment.req.PaymentStatisticsReq;
import com.lemnt.pay.adapter.admin.payment.res.PaymentStatisticsRes;
import com.lemnt.pay.application.payment.executor.PaymentStatisticsSummaryQueryExe;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 支付统计接口，实时聚合，区间含首含尾。
 *
 * <p>钱包余额与累计充值、支出为全量快照，不随区间变化，与源侧支付概览口径一致。
 */
@Tag(name = "支付统计")
@RestController
@RequestMapping("/trade/admin/payments")
@RequiredArgsConstructor
public class PaymentStatisticsController {

    private final PaymentStatisticsSummaryQueryExe summary;

    /** 支付与退款成功笔数、金额按创建时间归期。 */
    @GetMapping("/summary")
    @Operation(summary = "区间支付概览")
    @RequiresPermissions("trade:payment-statistics:query")
    public R<PaymentStatisticsRes> summary(@Valid @ModelAttribute PaymentStatisticsReq req) {
        return R.ok(
                PaymentStatisticsResConverter.toRes(
                        summary.execute(PaymentStatisticsResConverter.toQry(req))));
    }
}
