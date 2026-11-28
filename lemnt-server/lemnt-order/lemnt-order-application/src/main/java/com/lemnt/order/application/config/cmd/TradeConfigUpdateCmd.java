package com.lemnt.order.application.config.cmd;

import java.io.Serializable;
import java.util.List;

/**
 * 交易配置修改命令。
 */
public record TradeConfigUpdateCmd(
        List<String> afterSaleRefundReasons,
        List<String> afterSaleReturnReasons,
        Boolean deliveryExpressFreeEnabled,
        Integer deliveryExpressFreePrice,
        Boolean deliveryPickUpEnabled,
        Boolean brokerageEnabled,
        Integer brokerageEnabledCondition,
        Integer brokerageBindMode,
        List<String> brokeragePosterUrls,
        Integer brokerageFirstPercent,
        Integer brokerageSecondPercent,
        Integer brokerageWithdrawMinPrice,
        Integer brokerageWithdrawFeePercent,
        Integer brokerageFrozenDays,
        List<Integer> brokerageWithdrawTypes)
        implements Serializable {}
