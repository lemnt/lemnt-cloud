package com.lemnt.product.adapter.app.product;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.utils.SecurityUtils;
import com.lemnt.product.adapter.app.product.converter.ProductFavoriteReqConverter;
import com.lemnt.product.adapter.app.product.converter.ProductFavoriteResConverter;
import com.lemnt.product.adapter.app.product.req.AppProductFavoriteCreateReq;
import com.lemnt.product.adapter.app.product.req.AppProductFavoriteExistsReq;
import com.lemnt.product.adapter.app.product.req.AppProductFavoritePageReq;
import com.lemnt.product.adapter.app.product.res.AppProductFavoriteCountRes;
import com.lemnt.product.adapter.app.product.res.AppProductFavoriteCreateRes;
import com.lemnt.product.adapter.app.product.res.AppProductFavoriteDeleteRes;
import com.lemnt.product.adapter.app.product.res.AppProductFavoriteExistsRes;
import com.lemnt.product.adapter.app.product.res.AppProductFavoritePageRes;
import com.lemnt.product.application.product.cmd.ProductFavoriteDeleteCmd;
import com.lemnt.product.application.product.executor.ProductFavoriteCountQueryExe;
import com.lemnt.product.application.product.executor.ProductFavoriteCreateCmdExe;
import com.lemnt.product.application.product.executor.ProductFavoriteDeleteCmdExe;
import com.lemnt.product.application.product.executor.ProductFavoriteExistsQueryExe;
import com.lemnt.product.application.product.executor.ProductFavoritePageQueryExe;
import com.lemnt.product.application.product.qry.ProductFavoriteCountQry;
import com.lemnt.product.application.product.qry.ProductFavoriteExistsQry;

import io.swagger.v3.oas.annotations.Operation;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;

import jakarta.validation.Valid;

/**
 * 当前会员商品收藏
 */
@RestController
@RequestMapping("/app/favorites")
@RequiredArgsConstructor
public class AppProductFavoriteController {
    private final ProductFavoriteCreateCmdExe favoriteCreateCmdExe;
    private final ProductFavoritePageQueryExe favoritePageQueryExe;
    private final ProductFavoriteDeleteCmdExe favoriteDeleteCmdExe;
    private final ProductFavoriteExistsQueryExe favoriteExistsQueryExe;
    private final ProductFavoriteCountQueryExe favoriteCountQueryExe;

    /**
     * 登录后的独立写入，不接受userId参数。
     */
    @PostMapping
    @Operation(summary = "收藏商品")
    public R<AppProductFavoriteCreateRes> create(
            @Valid @RequestBody AppProductFavoriteCreateReq req) {
        return R.ok(
                new AppProductFavoriteCreateRes(
                        favoriteCreateCmdExe.execute(
                                ProductFavoriteReqConverter.create(
                                        SecurityUtils.getUserId(), req))));
    }

    /**
     * 本人分页，不能通过Query伪造其他会员。
     */
    @GetMapping
    @Operation(summary = "本人收藏分页")
    public R<AppProductFavoritePageRes> page(@Valid @ModelAttribute AppProductFavoritePageReq req) {
        var result =
                favoritePageQueryExe.execute(
                        ProductFavoriteReqConverter.page(SecurityUtils.getUserId(), req));
        return R.page(
                result.getRecords().stream().map(ProductFavoriteResConverter::page).toList(),
                result.getTotal());
    }

    /**
     * 取消只根据当前会员及商品匹配。
     */
    @DeleteMapping("/{spuId:[1-9][0-9]*}")
    @Operation(summary = "取消本人商品收藏")
    public R<AppProductFavoriteDeleteRes> delete(@PathVariable Long spuId) {
        return R.ok(
                new AppProductFavoriteDeleteRes(
                        favoriteDeleteCmdExe.execute(
                                new ProductFavoriteDeleteCmd(SecurityUtils.getUserId(), spuId))));
    }

    /**
     * 状态查询用于未知写入结果后核验。
     */
    @GetMapping("/exists")
    @Operation(summary = "查询本人收藏状态")
    public R<AppProductFavoriteExistsRes> exists(
            @Valid @ModelAttribute AppProductFavoriteExistsReq req) {
        return R.ok(
                new AppProductFavoriteExistsRes(
                        favoriteExistsQueryExe.execute(
                                new ProductFavoriteExistsQry(
                                        SecurityUtils.getUserId(), req.spuId()))));
    }

    /**
     * 本人收藏数量。
     */
    @GetMapping("/count")
    @Operation(summary = "本人收藏数量")
    public R<AppProductFavoriteCountRes> count() {
        return R.ok(
                new AppProductFavoriteCountRes(
                        favoriteCountQueryExe.execute(
                                new ProductFavoriteCountQry(SecurityUtils.getUserId()))));
    }
}
