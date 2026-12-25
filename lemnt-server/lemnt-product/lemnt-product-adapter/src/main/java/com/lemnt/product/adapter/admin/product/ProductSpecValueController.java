package com.lemnt.product.adapter.admin.product;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.product.adapter.admin.product.converter.ProductSpecValueReqConverter;
import com.lemnt.product.adapter.admin.product.converter.ProductSpecValueResConverter;
import com.lemnt.product.adapter.admin.product.req.ProductSpecValueCreateReq;
import com.lemnt.product.adapter.admin.product.req.ProductSpecValuePageReq;
import com.lemnt.product.adapter.admin.product.req.ProductSpecValueSimpleReq;
import com.lemnt.product.adapter.admin.product.req.ProductSpecValueSummaryReq;
import com.lemnt.product.adapter.admin.product.req.ProductSpecValueUpdateReq;
import com.lemnt.product.adapter.admin.product.res.*;
import com.lemnt.product.application.product.executor.*;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.*;

import java.util.List;

/** 商品规格值管理 */
@Tag(name = "商品规格值管理")
@RestController
@RequestMapping("/spec-values")
@RequiredArgsConstructor
public class ProductSpecValueController {
    private final ProductSpecValuePageQueryExe specValuePageQueryExe;
    private final ProductSpecValueSimpleListQueryExe specValueSimpleListQueryExe;
    private final ProductSpecValueDetailQueryExe specValueDetailQueryExe;
    private final ProductSpecValueCreateCmdExe specValueCreateCmdExe;
    private final ProductSpecValueUpdateCmdExe specValueUpdateCmdExe;
    private final ProductSpecValueDeleteCmdExe specValueDeleteCmdExe;

    /** 分页查询。 */
    @GetMapping
    @Operation(summary = "规格字典分页")
    @RequiresPermissions("product:spec-value:list")
    public R<ProductSpecValuePageRes> page(@Valid @ModelAttribute ProductSpecValuePageReq req) {
        var value = specValuePageQueryExe.execute(ProductSpecValueReqConverter.page(req));
        return R.page(
                value.getRecords().stream().map(ProductSpecValueResConverter::page).toList(),
                value.getTotal());
    }

    /** 查询有限条选择数据。 */
    @GetMapping("/summaries")
    @Operation(summary = "按规格项批量查询规格值数量和预览")
    @RequiresPermissions("product:spec-value:list")
    public R<List<ProductSpecValueSummaryRes>> summaries(
            @Valid @ModelAttribute ProductSpecValueSummaryReq req) {
        return R.ok(
                specValuePageQueryExe.summaries(req.specIds()).stream()
                        .map(
                                v ->
                                        new ProductSpecValueSummaryRes(
                                                v.specId(), v.valueCount(), v.previewValues()))
                        .toList());
    }

    @GetMapping("/simple")
    @Operation(summary = "规格字典选择查询")
    @RequiresPermissions("product:spec-value:query")
    public R<List<ProductSpecValueSimpleRes>> simple(
            @Valid @ModelAttribute ProductSpecValueSimpleReq req) {
        return R.ok(
                specValueSimpleListQueryExe
                        .execute(ProductSpecValueReqConverter.simple(req))
                        .stream()
                        .map(ProductSpecValueResConverter::simple)
                        .toList());
    }

    /** 查询详情。 */
    @GetMapping("/{id}")
    @Operation(summary = "规格字典详情")
    @RequiresPermissions("product:spec-value:query")
    public R<ProductSpecValueDetailRes> detail(@PathVariable Long id) {
        var value = specValueDetailQueryExe.execute(id);
        return value == null ? R.fail("规格字典不存在") : R.ok(ProductSpecValueResConverter.detail(value));
    }

    /** 新增字典。 */
    @PostMapping
    @Operation(summary = "新增规格字典")
    @RequiresPermissions("product:spec-value:add")
    public R<ProductSpecValueCreateRes> create(@Valid @RequestBody ProductSpecValueCreateReq req) {
        return R.ok(
                ProductSpecValueResConverter.create(
                        specValueCreateCmdExe.execute(ProductSpecValueReqConverter.create(req))));
    }

    /** 修改字典。 */
    @PutMapping("/{id}")
    @Operation(summary = "修改规格字典")
    @RequiresPermissions("product:spec-value:edit")
    public R<ProductSpecValueUpdateRes> update(
            @PathVariable Long id, @Valid @RequestBody ProductSpecValueUpdateReq req) {
        return R.ok(
                ProductSpecValueResConverter.update(
                        specValueUpdateCmdExe.execute(
                                ProductSpecValueReqConverter.update(id, req))));
    }

    /** 删除规格值并保留SKU快照。 */
    @DeleteMapping("/{id}")
    @Operation(summary = "删除规格值并保留SKU快照")
    @RequiresPermissions("product:spec-value:remove")
    public R<Boolean> delete(@PathVariable Long id) {
        return R.ok(specValueDeleteCmdExe.execute(id));
    }
}
