package com.lemnt.order.application.aftersale.executor;

import com.lemnt.order.application.aftersale.cmd.AfterSaleCreateCmd;
import com.lemnt.order.application.aftersale.converter.AfterSaleDTOConverter;
import com.lemnt.order.application.aftersale.dto.AfterSaleDTO;
import com.lemnt.order.application.aftersale.service.AfterSaleService;
import com.lemnt.order.domain.order.model.TradeOperator;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/**
 * 商品售后申请执行器。
 */
@Component
@RequiredArgsConstructor
public class AfterSaleCreateCmdExe {
    private final AfterSaleService service;

    /**
     * 执行商品售后流程并返回应用结果。
     */
    public AfterSaleDTO execute(AfterSaleCreateCmd value) {
        return AfterSaleDTOConverter.toDTO(service.create(value));
    }

    /**
     * 由后台已认证上下文提供操作者，不能取客户端字段。
     */
    public AfterSaleDTO executeForAdmin(AfterSaleCreateCmd value, Long operatorId) {
        return AfterSaleDTOConverter.toDTO(
                service.create(value, TradeOperator.administrator(operatorId)));
    }

    /**
     * 会员本人申请，领域层再次核验订单归属。
     */
    public AfterSaleDTO executeForMember(AfterSaleCreateCmd value, Long memberId) {
        return AfterSaleDTOConverter.toDTO(service.create(value, TradeOperator.member(memberId)));
    }
}
