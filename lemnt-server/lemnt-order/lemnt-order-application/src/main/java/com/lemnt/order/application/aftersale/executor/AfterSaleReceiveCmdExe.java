package com.lemnt.order.application.aftersale.executor;

import com.lemnt.order.application.aftersale.converter.AfterSaleDTOConverter;
import com.lemnt.order.application.aftersale.dto.AfterSaleDTO;
import com.lemnt.order.application.aftersale.service.AfterSaleService;
import com.lemnt.order.domain.order.model.TradeOperator;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * 商品售后确认收货执行器。
 */
@Component
@RequiredArgsConstructor
public class AfterSaleReceiveCmdExe {
    private final AfterSaleService service;

    /**
     * 执行商品售后流程并返回应用结果。
     */
    public AfterSaleDTO execute(String value) {
        return AfterSaleDTOConverter.toDTO(service.receive(value));
    }

    /**
     * 由后台已认证上下文提供操作者，不能取客户端字段。
     */
    public AfterSaleDTO executeForAdmin(String value, Long operatorId) {
        return AfterSaleDTOConverter.toDTO(
                service.receive(value, TradeOperator.administrator(operatorId)));
    }
}
