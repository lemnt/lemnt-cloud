package com.lemnt.order.adapter.admin.statistics;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.order.adapter.admin.statistics.converter.ProductSalesResConverter;
import com.lemnt.order.adapter.admin.statistics.req.ProductSalesRankReq;
import com.lemnt.order.adapter.admin.statistics.req.TradeStatisticsReq;
import com.lemnt.order.adapter.admin.statistics.res.ProductSalesDayRes;
import com.lemnt.order.adapter.admin.statistics.res.ProductSalesRankRes;
import com.lemnt.order.adapter.admin.statistics.res.ProductSalesSummaryRes;
import com.lemnt.order.application.order.executor.ProductSalesDayListQueryExe;
import com.lemnt.order.application.order.executor.ProductSalesRankPageQueryExe;
import com.lemnt.order.application.order.executor.ProductSalesSummaryQueryExe;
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
 * 商品销售统计接口。
 *
 * <p>销售事实（件数、实付金额、退货）在交易上下文，故该统计位于 lemnt-order，
 * 而非按源侧目录放在商品服务；商品服务只承担浏览与库存维度。区间含首含尾。
 */
@Tag(name = "商品销售统计")
@RestController
@RequestMapping("/trade/admin/statistics/products")
@RequiredArgsConstructor
public class ProductSalesStatisticsController {

    private final ProductSalesSummaryQueryExe summary;
    private final ProductSalesDayListQueryExe list;
    private final ProductSalesRankPageQueryExe rank;

    /** 销售额按订单创建时间归期，退款金额按售后完成时间归期，两者不做净额抵扣。 */
    @GetMapping("/analyse")
    @Operation(summary = "区间商品销售概览")
    @RequiresPermissions("trade:statistics:query")
    public R<ProductSalesSummaryRes> analyse(@Valid @ModelAttribute TradeStatisticsReq req) {
        return R.ok(
                ProductSalesResConverter.toSummary(
                        summary.execute(ProductSalesResConverter.toQry(req))));
    }

    /** 按订单创建自然日升序返回。 */
    @GetMapping("/list")
    @Operation(summary = "区间商品销售按日统计")
    @RequiresPermissions("trade:statistics:query")
    public R<List<ProductSalesDayRes>> list(@Valid @ModelAttribute TradeStatisticsReq req) {
        return R.ok(
                list.execute(ProductSalesResConverter.toQry(req)).stream()
                        .map(ProductSalesResConverter::toDay)
                        .toList());
    }

    /** 同值时按SPU编号升序，保证翻页稳定。 */
    @GetMapping("/rank-page")
    @Operation(summary = "商品销售排行分页")
    @RequiresPermissions("trade:statistics:query")
    public R<ProductSalesRankRes> rankPage(@Valid @ModelAttribute ProductSalesRankReq req) {
        var page = rank.execute(ProductSalesResConverter.toRankQry(req));

        return R.page(
                page.getRecords().stream().map(ProductSalesResConverter::toRank).toList(),
                page.getTotal());
    }
}
