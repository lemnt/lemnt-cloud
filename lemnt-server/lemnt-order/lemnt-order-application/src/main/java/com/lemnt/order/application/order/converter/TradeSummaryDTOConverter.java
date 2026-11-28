package com.lemnt.order.application.order.converter;

import com.lemnt.order.application.order.dto.TradeSummaryDTO;
import com.lemnt.order.domain.order.model.TradeStatistics;

/**
 * 交易统计领域聚合到应用输出的转换。
 */
public final class TradeSummaryDTOConverter {

    private TradeSummaryDTOConverter() {}

    /**
     * 汇总转换，金额保持数据库元精度。
     */
    public static TradeSummaryDTO toDto(TradeStatistics.Summary value) {
        return new TradeSummaryDTO(
                value.orderCount(),
                value.paidOrderCount(),
                value.buyerCount(),
                value.orderPrice(),
                value.paidPrice(),
                value.discountPrice(),
                value.deliveryPrice(),
                value.adjustmentPrice(),
                value.usePoint(),
                value.givePoint(),
                value.refundCount(),
                value.refundPrice());
    }
}
