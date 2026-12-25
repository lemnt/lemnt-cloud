package com.lemnt.product.adapter.admin.product;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.common.security.utils.SecurityUtils;
import com.lemnt.product.adapter.admin.product.converter.ProductManagementReqConverter;
import com.lemnt.product.adapter.admin.product.converter.ProductManagementResConverter;
import com.lemnt.product.adapter.admin.product.req.ProductSpuCategoryMoveReq;
import com.lemnt.product.adapter.admin.product.req.ProductStockAdjustmentReq;
import com.lemnt.product.adapter.admin.product.res.ProductSpuCategoryMoveRes;
import com.lemnt.product.adapter.admin.product.res.ProductStockAdjustmentRes;
import com.lemnt.product.application.product.executor.ProductSpuCategoryMoveCmdExe;
import com.lemnt.product.application.product.executor.ProductStockAdjustCmdExe;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;

import jakarta.validation.Valid;

@Tag(name = "商品批量运营")
@RestController
@RequestMapping("/spus")
@RequiredArgsConstructor
public class ProductSpuBatchManageController {
    private final ProductSpuCategoryMoveCmdExe moveCmdExe;
    private final ProductStockAdjustCmdExe stockAdjustCmdExe;

    @PutMapping("/{id}/category")
    @RequiresPermissions({"product:spu:list", "product:spu:edit", "product:category:list"})
    @Operation(summary = "移动商品分类（仅更新分类）")
    public R<ProductSpuCategoryMoveRes> move(
            @PathVariable Long id, @Valid @RequestBody ProductSpuCategoryMoveReq req) {
        return R.ok(
                ProductManagementResConverter.move(
                        moveCmdExe.execute(ProductManagementReqConverter.move(id, req))));
    }

    @PutMapping("/{id}/stock-adjustments/{skuId}")
    @RequiresPermissions({"product:spu:list", "product:spu:query", "product:spu:edit"})
    @Operation(summary = "调整单SKU可用库存，按原请求编号幂等")
    public R<ProductStockAdjustmentRes> adjust(
            @PathVariable Long id,
            @PathVariable Long skuId,
            @Valid @RequestBody ProductStockAdjustmentReq req) {
        return R.ok(
                ProductManagementResConverter.adjust(
                        stockAdjustCmdExe.execute(
                                ProductManagementReqConverter.adjust(
                                        id, skuId, SecurityUtils.getUserId(), req))));
    }
}
