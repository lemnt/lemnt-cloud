package com.lemnt.order.infrastructure.aftersale.gateway;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.lemnt.common.domain.model.PageResult;
import com.lemnt.order.domain.aftersale.gateway.AfterSaleGateway;
import com.lemnt.order.domain.aftersale.model.AfterSale;
import com.lemnt.order.domain.aftersale.model.AfterSaleFilter;
import com.lemnt.order.domain.aftersale.model.AfterSaleStatusCount;
import com.lemnt.order.domain.aftersale.model.AfterSaleSummary;
import com.lemnt.order.infrastructure.aftersale.converter.AfterSaleConverter;
import com.lemnt.order.infrastructure.aftersale.dataobject.AfterSaleDO;
import com.lemnt.order.infrastructure.aftersale.mapper.AfterSaleMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 售后表持久化，不跨表更新订单或支付退款。
 */
@Component
@RequiredArgsConstructor
public class AfterSaleGatewayImpl implements AfterSaleGateway {
    private final AfterSaleMapper mapper;

    @Override
    public List<AfterSaleStatusCount> statusCounts(AfterSaleFilter filter) {
        return mapper.statusCounts(filter);
    }

    @Override
    public AfterSaleSummary summary(AfterSaleFilter filter) {
        return mapper.summary(filter);
    }

    @Override
    public PageResult<AfterSale> afterSalePage(AfterSaleFilter filter) {
        var page =
                mapper.pageWithOrder(
                        new Page<>((long) filter.offset() / filter.limit() + 1, filter.limit()),
                        filter);
        return PageResult.of(
                page.getRecords().stream().map(AfterSaleConverter::toModel).toList(),
                page.getTotal());
    }

    @Override
    public AfterSale afterSale(String no) {
        return AfterSaleConverter.toModel(mapper.byNo(no));
    }

    @Override
    public AfterSale lockAfterSale(String no) {
        return AfterSaleConverter.toModel(mapper.lockByNo(no));
    }

    @Override
    public List<AfterSale> afterSales(String orderNo) {
        return mapper
                .byOrder(orderNo)
                .stream()
                .map(AfterSaleConverter::toModel)
                .toList();
    }

    @Override
    public void saveAfterSale(AfterSale value) {
        mapper.insert(AfterSaleConverter.toDO(value));
    }

    @Override
    public boolean updateAfterSale(AfterSale value, String expectedStatus) {
        return mapper.update(
                        null,
                        Wrappers.<AfterSaleDO>lambdaUpdate()
                                .eq(AfterSaleDO::getRefundNo, value.refundNo())
                                .eq(AfterSaleDO::getStatus, expectedStatus)
                                .set(AfterSaleDO::getStatus, value.status())
                                .set(AfterSaleDO::getAuditUserId, value.auditUserId())
                                .set(AfterSaleDO::getDecisionReason, value.decisionReason())
                                .set(AfterSaleDO::getDecidedAt, value.decidedAt())
                                .set(AfterSaleDO::getReturnCarrierCode, value.returnCarrierCode())
                                .set(AfterSaleDO::getReturnTrackingNo, value.returnTrackingNo())
                                .set(AfterSaleDO::getReturnShippedAt, value.returnShippedAt())
                                .set(AfterSaleDO::getReturnReceivedAt, value.returnReceivedAt()))
                == 1;
    }

    @Override
    public boolean startPaymentRefund(String no) {
        return mapper.update(
                        null,
                        Wrappers.<AfterSaleDO>lambdaUpdate()
                                .eq(AfterSaleDO::getRefundNo, no)
                                .eq(AfterSaleDO::getStatus, "WAIT_REFUND")
                                .set(AfterSaleDO::getStatus, "REFUNDING"))
                == 1;
    }

    @Override
    public boolean completePaymentRefund(String no, LocalDateTime time) {
        return mapper.update(
                        null,
                        Wrappers.<AfterSaleDO>lambdaUpdate()
                                .eq(AfterSaleDO::getRefundNo, no)
                                .eq(AfterSaleDO::getStatus, "REFUNDING")
                                .set(AfterSaleDO::getStatus, "REFUNDED")
                                .set(AfterSaleDO::getRefundTime, time))
                == 1;
    }

    @Override
    public boolean activeRefund(String orderNo) {
        return mapper.activeRefund(orderNo);
    }

    @Override
    public boolean hasRefunded(String orderNo) {
        return mapper.hasRefunded(orderNo);
    }

    @Override
    public AfterSale findRequest(String orderNo, String requestNo) {
        return AfterSaleConverter.toModel(mapper.byRequest(orderNo, requestNo));
    }
}
