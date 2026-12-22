package com.lemnt.order.adapter.admin.statistics;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.order.adapter.admin.statistics.converter.TradeStatisticsResConverter;
import com.lemnt.order.adapter.admin.statistics.req.TradeStatisticsReq;
import com.lemnt.order.adapter.admin.statistics.res.TradeStatisticsRes;
import com.lemnt.order.application.order.executor.TradeOrderComparisonQueryExe;
import com.lemnt.order.application.order.executor.TradeStatisticsListQueryExe;
import com.lemnt.order.application.order.executor.TradeSummaryQueryExe;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 交易统计接口，全部为实时聚合，区间含首含尾。
 */
@Tag(name = "交易统计")
@RestController
@RequestMapping("/trade/admin/statistics")
@RequiredArgsConstructor
public class TradeStatisticsController {

    private final TradeSummaryQueryExe summary;
    private final TradeStatisticsListQueryExe list;
    private final TradeOrderComparisonQueryExe comparison;

    /** 已支付口径含已退款订单，退款金额单独列示，不做净额抵扣。 */
    @GetMapping("/summary")
    @Operation(summary = "区间交易汇总")
    @RequiresPermissions("trade:statistics:query")
    public R<TradeStatisticsRes> summary(@Valid @ModelAttribute TradeStatisticsReq req) {
        return R.ok(
                TradeStatisticsResConverter.toRes(
                        summary.execute(TradeStatisticsResConverter.toQry(req))));
    }

    /** 订单按创建日归期、退款按售后完成日归期。 */
    @GetMapping("/list")
    @Operation(summary = "区间交易按日统计")
    @RequiresPermissions("trade:statistics:query")
    public R<List<TradeStatisticsRes.Day>> list(@Valid @ModelAttribute TradeStatisticsReq req) {
        return R.ok(
                TradeStatisticsResConverter.toDays(
                        list.execute(TradeStatisticsResConverter.toQry(req))));
    }

    /** 上期取不到数据时增长率为空，前端显示为无对比数据。 */
    @GetMapping("/order-comparison")
    @Operation(summary = "交易环比对比")
    @RequiresPermissions("trade:statistics:query")
    public R<TradeStatisticsRes.Comparison> orderComparison(
            @Valid @ModelAttribute TradeStatisticsReq req) {
        return R.ok(
                TradeStatisticsResConverter.toComparison(
                        comparison.execute(TradeStatisticsResConverter.toQry(req))));
    }
}
