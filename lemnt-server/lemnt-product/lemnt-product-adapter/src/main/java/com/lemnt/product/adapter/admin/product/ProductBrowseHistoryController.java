package com.lemnt.product.adapter.admin.product;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.product.adapter.admin.product.converter.ProductBrowseHistoryReqConverter;
import com.lemnt.product.adapter.admin.product.converter.ProductBrowseHistoryResConverter;
import com.lemnt.product.adapter.admin.product.req.ProductBrowseHistoryPageReq;
import com.lemnt.product.adapter.admin.product.res.ProductBrowseHistoryPageRes;
import com.lemnt.product.application.product.executor.ProductBrowseHistoryPageQueryExe;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 浏览足迹只读管理，按权限及显式筛选查询。
 */
@RestController
@RequestMapping("/browse-historys")
@RequiredArgsConstructor
public class ProductBrowseHistoryController {
    private final ProductBrowseHistoryPageQueryExe browseHistoryPageQueryExe;

    /**
     * 商品详情关联记录分页。
     */
    @GetMapping
    @Operation(summary = "商品浏览足迹记录分页")
    @RequiresPermissions("product:browse-history:list")
    public R<ProductBrowseHistoryPageRes> page(
            @Valid @ModelAttribute ProductBrowseHistoryPageReq req) {
        var result = browseHistoryPageQueryExe.execute(ProductBrowseHistoryReqConverter.page(req));
        return R.page(
                result.getRecords().stream().map(ProductBrowseHistoryResConverter::page).toList(),
                result.getTotal());
    }
}
