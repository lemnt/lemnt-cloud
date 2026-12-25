package com.lemnt.product.adapter.admin.product.converter;

import com.lemnt.product.application.product.cmd.ProductStockAdjustCmd;
import com.lemnt.product.application.product.cmd.ProductSpuCategoryMoveCmd;
import com.lemnt.product.adapter.admin.product.req.ProductStockAdjustmentReq;
import com.lemnt.product.adapter.admin.product.req.ProductSpuCategoryMoveReq;
import com.lemnt.product.adapter.admin.product.req.*;
import com.lemnt.product.application.product.qry.*;

/** 商品管理新增接口请求转换。 */
public final class ProductManagementReqConverter {
    private ProductManagementReqConverter() {}

    /** 转换品牌分页。 */
    public static ProductBrandPageQry brands(ProductBrandPageReq req) {
        return new ProductBrandPageQry(
                req.name(),
                req.status(),
                req.pageNum() == null ? 1 : req.pageNum(),
                req.pageSize() == null ? 20 : req.pageSize());
    }

    /** 转换品牌选择。 */
    public static ProductBrandSimpleListQry brandSimple(ProductBrandSimpleReq req) {
        return new ProductBrandSimpleListQry(req.name(), req.limit() == null ? 20 : req.limit());
    }

    /** 转换商品统计。 */
    public static ProductSpuCountQry counts(ProductSpuCountReq req) {
        return new ProductSpuCountQry(req.name(), req.keyword(), req.categoryId(), req.brandId());
    }

    /** 转换商品选择。 */
    public static ProductSpuSimpleListQry simple(ProductSpuSimpleReq req) {
        return new ProductSpuSimpleListQry(req.name(), req.limit() == null ? 20 : req.limit());
    }

    /** 导出使用独立请求，不能通过页码截断数据。 */
    public static ProductSpuExportQry export(ProductSpuExportReq req) {
        return new ProductSpuExportQry(
                req.name(),
                req.keyword(),
                req.status(),
                req.categoryId(),
                req.brandId(),
                req.stockStatus());
    }

    public static ProductSpuCategoryMoveCmd move(Long id, ProductSpuCategoryMoveReq req) {
        return new ProductSpuCategoryMoveCmd(id, req.expectedCategoryId(), req.targetCategoryId());
    }

    public static ProductStockAdjustCmd adjust(
            Long id, Long skuId, Long operatorId, ProductStockAdjustmentReq req) {
        return new ProductStockAdjustCmd(
                id,
                skuId,
                operatorId,
                req.requestNo(),
                req.expectedStock(),
                req.delta(),
                req.reason());
    }
}
