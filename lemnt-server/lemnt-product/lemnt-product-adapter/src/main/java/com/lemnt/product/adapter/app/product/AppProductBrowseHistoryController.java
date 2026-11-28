package com.lemnt.product.adapter.app.product;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.common.security.utils.SecurityUtils;
import com.lemnt.product.adapter.app.product.converter.ProductBrowseHistoryReqConverter;
import com.lemnt.product.adapter.app.product.converter.ProductBrowseHistoryResConverter;
import com.lemnt.product.adapter.app.product.req.AppProductBrowseHistoryCreateReq;
import com.lemnt.product.adapter.app.product.req.AppProductBrowseHistoryDeleteReq;
import com.lemnt.product.adapter.app.product.req.AppProductBrowseHistoryPageReq;
import com.lemnt.product.adapter.app.product.res.AppProductBrowseHistoryClearRes;
import com.lemnt.product.adapter.app.product.res.AppProductBrowseHistoryCreateRes;
import com.lemnt.product.adapter.app.product.res.AppProductBrowseHistoryDeleteRes;
import com.lemnt.product.adapter.app.product.res.AppProductBrowseHistoryPageRes;
import com.lemnt.product.application.product.cmd.ProductBrowseHistoryClearCmd;
import com.lemnt.product.application.product.cmd.ProductBrowseHistoryDeleteCmd;
import com.lemnt.product.application.product.executor.ProductBrowseHistoryClearCmdExe;
import com.lemnt.product.application.product.executor.ProductBrowseHistoryCreateCmdExe;
import com.lemnt.product.application.product.executor.ProductBrowseHistoryDeleteCmdExe;
import com.lemnt.product.application.product.executor.ProductBrowseHistoryPageQueryExe;

import io.swagger.v3.oas.annotations.Operation;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;

import jakarta.validation.Valid;

/**
 * 当前会员浏览足迹
 */
@RestController
@RequestMapping("/app/browse-historys")
@RequiredArgsConstructor
public class AppProductBrowseHistoryController {
    private final ProductBrowseHistoryCreateCmdExe browseHistoryCreateCmdExe;
    private final ProductBrowseHistoryPageQueryExe browseHistoryPageQueryExe;
    private final ProductBrowseHistoryDeleteCmdExe browseHistoryDeleteCmdExe;
    private final ProductBrowseHistoryClearCmdExe browseHistoryClearCmdExe;

    /**
     * 本人分页，不能通过Query伪造其他会员。
     */
    @GetMapping
    @Operation(summary = "本人足迹分页")
    public R<AppProductBrowseHistoryPageRes> page(
            @Valid @ModelAttribute AppProductBrowseHistoryPageReq req) {
        var result =
                browseHistoryPageQueryExe.execute(
                        ProductBrowseHistoryReqConverter.page(SecurityUtils.getUserId(), req));
        return R.page(
                result.getRecords().stream().map(ProductBrowseHistoryResConverter::page).toList(),
                result.getTotal());
    }

    /**
     * 登录后的独立写入。
     */
    @PostMapping
    @Operation(summary = "记录本人最近浏览")
    public R<AppProductBrowseHistoryCreateRes> create(
            @Valid @RequestBody AppProductBrowseHistoryCreateReq req) {
        return R.ok(
                new AppProductBrowseHistoryCreateRes(
                        browseHistoryCreateCmdExe.execute(
                                ProductBrowseHistoryReqConverter.create(
                                        SecurityUtils.getUserId(), req))));
    }

    /**
     * 空数组不能隐式清空。
     */
    @DeleteMapping
    @Operation(summary = "隐藏本人指定商品足迹")
    public R<AppProductBrowseHistoryDeleteRes> delete(
            @Valid @RequestBody AppProductBrowseHistoryDeleteReq req) {
        return R.ok(
                new AppProductBrowseHistoryDeleteRes(
                        browseHistoryDeleteCmdExe.execute(
                                new ProductBrowseHistoryDeleteCmd(
                                        SecurityUtils.getUserId(), req.spuIds()))));
    }

    /**
     * 显式清空当前会员足迹，保留后台事实。
     */
    @DeleteMapping("/clear")
    @Operation(summary = "清空本人足迹")
    public R<AppProductBrowseHistoryClearRes> clear() {
        return R.ok(
                new AppProductBrowseHistoryClearRes(
                        browseHistoryClearCmdExe.execute(
                                new ProductBrowseHistoryClearCmd(SecurityUtils.getUserId()))));
    }
}
