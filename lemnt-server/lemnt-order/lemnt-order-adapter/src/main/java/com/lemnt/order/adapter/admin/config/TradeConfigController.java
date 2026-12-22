package com.lemnt.order.adapter.admin.config;

import com.lemnt.common.core.domain.R;
import com.lemnt.common.security.annotation.RequiresPermissions;
import com.lemnt.order.adapter.admin.config.converter.TradeConfigReqConverter;
import com.lemnt.order.adapter.admin.config.converter.TradeConfigResConverter;
import com.lemnt.order.adapter.admin.config.req.TradeConfigUpdateReq;
import com.lemnt.order.adapter.admin.config.res.TradeConfigDetailRes;
import com.lemnt.order.application.config.executor.TradeConfigDetailQueryExe;
import com.lemnt.order.application.config.executor.TradeConfigUpdateCmdExe;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/**
 * 交易基础配置接口。
 */
@Tag(name = "交易基础配置")
@RestController
@RequestMapping("/trade/admin/config")
@RequiredArgsConstructor
public class TradeConfigController {
    private final TradeConfigDetailQueryExe detail;
    private final TradeConfigUpdateCmdExe update;

    /**
     * 读取完整交易配置。
     */
    @GetMapping
    @Operation(summary = "查询交易配置")
    @RequiresPermissions("trade:config:query")
    public R<TradeConfigDetailRes> detail() {
        return R.ok(TradeConfigResConverter.tradeConfigDetail(detail.execute()));
    }

    /**
     * 保存完整交易配置。
     */
    @PutMapping
    @Operation(summary = "修改交易配置")
    @RequiresPermissions("trade:config:update")
    public R<Boolean> update(@Valid @RequestBody TradeConfigUpdateReq req) {
        return R.ok(update.execute(TradeConfigReqConverter.tradeConfigUpdate(req)));
    }
}
