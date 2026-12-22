package com.lemnt.order.adapter.admin.statistics.converter;

import com.lemnt.order.adapter.admin.statistics.req.ProductSalesRankReq;
import com.lemnt.order.adapter.admin.statistics.req.TradeStatisticsReq;
import com.lemnt.order.adapter.admin.statistics.res.ProductSalesDayRes;
import com.lemnt.order.adapter.admin.statistics.res.ProductSalesRankRes;
import com.lemnt.order.adapter.admin.statistics.res.ProductSalesSummaryRes;
import com.lemnt.order.application.order.dto.ProductSalesStatisticsDTO;
import com.lemnt.order.application.order.qry.ProductSalesRankPageQry;
import com.lemnt.order.application.order.qry.TradeStatisticsQry;

import java.math.BigDecimal;
import java.time.format.DateTimeFormatter;

/**
 * 商品销售统计 HTTP 边界转换。
 *
 * <p>请求日期含当天，展开为应用层右开区间；金额按两位小数字符串输出，空值按 0 处理。
 */
public final class ProductSalesResConverter {

    private static final DateTimeFormatter DAY = DateTimeFormatter.ISO_LOCAL_DATE;
    private static final int DEFAULT_PAGE_SIZE = 20;

    private ProductSalesResConverter() {}

    /**
     * 区间转换，结束日期后移一天形成右开区间。
     */
    public static TradeStatisticsQry toQry(TradeStatisticsReq req) {
        return new TradeStatisticsQry(req.from(), req.to().plusDays(1));
    }

    /**
     * 排行分页转换，分页与排序取默认值。
     */
    public static ProductSalesRankPageQry toRankQry(ProductSalesRankReq req) {
        return new ProductSalesRankPageQry(
                req.from(),
                req.to().plusDays(1),
                req.sort(),
                req.pageNum() == null ? 1 : req.pageNum(),
                req.pageSize() == null ? DEFAULT_PAGE_SIZE : req.pageSize());
    }

    public static ProductSalesSummaryRes toSummary(ProductSalesStatisticsDTO dto) {
        return new ProductSalesSummaryRes(
                dto.spuCount(),
                dto.skuCount(),
                dto.saleQuantity(),
                amount(dto.saleAmount()),
                dto.refundQuantity(),
                amount(dto.refundAmount()),
                dto.orderCount());
    }

    public static ProductSalesDayRes toDay(ProductSalesStatisticsDTO.Day value) {
        return new ProductSalesDayRes(
                value.day() == null ? null : value.day().format(DAY),
                value.orderCount(),
                value.saleQuantity(),
                amount(value.saleAmount()),
                value.refundQuantity());
    }

    public static ProductSalesRankRes toRank(ProductSalesStatisticsDTO.Rank value) {
        return new ProductSalesRankRes(
                value.spuId(),
                value.spuName(),
                value.saleQuantity(),
                amount(value.saleAmount()),
                value.orderCount());
    }

    private static String amount(BigDecimal value) {
        return (value == null ? BigDecimal.ZERO : value).setScale(2).toPlainString();
    }
}
