package com.lemnt.pay.infrastructure.paymentrefund.gateway;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.lemnt.common.domain.model.PageResult;
import com.lemnt.pay.domain.channel.gateway.PayAppGateway;
import com.lemnt.pay.domain.payment.gateway.TradePaymentGateway;
import com.lemnt.pay.domain.paymentrefund.gateway.PaymentRefundGateway;
import com.lemnt.pay.domain.paymentrefund.model.PaymentRefund;
import com.lemnt.pay.domain.paymentrefund.model.PaymentRefundFilter;
import com.lemnt.pay.domain.paymentrefund.model.PaymentRefundOrderTotal;
import com.lemnt.pay.domain.paymentrefund.model.PaymentRefundTotal;
import com.lemnt.pay.infrastructure.paymentrefund.converter.PaymentRefundConverter;
import com.lemnt.pay.infrastructure.paymentrefund.dataobject.PaymentRefundDO;
import com.lemnt.pay.infrastructure.paymentrefund.mapper.PaymentRefundMapper;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

/** 支付退款表存储实现。 */
@Component
@RequiredArgsConstructor
public class PaymentRefundGatewayImpl implements PaymentRefundGateway {
    private final PaymentRefundMapper mapper;
    private final TradePaymentGateway payments;
    private final PayAppGateway apps;

    @Override
    public PaymentRefundTotal total(String orderNo) {
        var value = mapper.total(orderNo);
        return new PaymentRefundTotal(value.refundCount(), value.refundAmount());
    }

    @Override
    public List<PaymentRefundOrderTotal> totalsByOrder(
            String afterOrderNo, int limit, List<String> orderNos) {
        return mapper.totalsByOrder(afterOrderNo, limit, orderNos).stream()
                .map(
                        value ->
                                new PaymentRefundOrderTotal(
                                        value.orderNo(), value.refundCount(), value.refundAmount()))
                .toList();
    }

    @Override
    public BigDecimal totalAmount(String paymentNo, String excludedRefundNo, boolean successOnly) {
        return mapper
                .selectList(
                        Wrappers.lambdaQuery(PaymentRefundDO.class)
                                .eq(PaymentRefundDO::getPaymentNo, paymentNo)
                                .ne(
                                        excludedRefundNo != null,
                                        PaymentRefundDO::getRefundNo,
                                        excludedRefundNo)
                                .eq(successOnly, PaymentRefundDO::getStatus, "SUCCESS"))
                .stream()
                .map(PaymentRefundDO::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    @Override
    public PaymentRefund find(String refundNo) {
        return PaymentRefundConverter.toModel(mapper.selectById(refundNo));
    }

    @Override
    public List<PaymentRefund> waitingForQuery(String afterRefundNo, int limit) {
        return mapper
                .selectList(
                        Wrappers.lambdaQuery(PaymentRefundDO.class)
                                .gt(PaymentRefundDO::getRefundNo, afterRefundNo)
                                .eq(PaymentRefundDO::getStatus, "WAITING")
                                .eq(PaymentRefundDO::getChannel, "WECHAT")
                                .orderByAsc(PaymentRefundDO::getRefundNo)
                                .last("LIMIT " + limit))
                .stream()
                .map(PaymentRefundConverter::toModel)
                .toList();
    }

    @Override
    public PaymentRefund findByAfterSaleNo(String afterSaleNo) {
        return PaymentRefundConverter.toModel(
                mapper.selectOne(
                        Wrappers.lambdaQuery(PaymentRefundDO.class)
                                .eq(PaymentRefundDO::getAfterSaleNo, afterSaleNo)));
    }

    @Override
    public void save(PaymentRefund refund) {
        var payment = payments.findByPaymentNo(refund.paymentNo());
        var app =
                payment == null || payment.appKey() == null
                        ? null
                        : apps.findByAppKey(payment.appKey());
        var row = PaymentRefundConverter.toDO(refund);
        row.setNotifyUrl(app == null ? null : app.refundNotifyUrl());
        mapper.insert(row);
    }

    @Override
    public boolean updateResult(PaymentRefund refund) {
        return mapper.updateResult(refund.refundNo(), refund.status(), refund.channelRefundNo())
                == 1;
    }

    @Override
    public PageResult<PaymentRefund> page(PaymentRefundFilter filter) {
        var page =
                mapper.selectPage(
                        new Page<>(filter.pageNum(), filter.pageSize()),
                        Wrappers.lambdaQuery(PaymentRefundDO.class)
                                .eq(
                                        filter.afterSaleNo() != null,
                                        PaymentRefundDO::getAfterSaleNo,
                                        filter.afterSaleNo())
                                .eq(
                                        filter.paymentNo() != null,
                                        PaymentRefundDO::getPaymentNo,
                                        filter.paymentNo())
                                .eq(
                                        filter.status() != null,
                                        PaymentRefundDO::getStatus,
                                        filter.status())
                                .orderByDesc(PaymentRefundDO::getCreateTime)
                                .orderByDesc(PaymentRefundDO::getRefundNo));
        return PageResult.of(
                page.getRecords().stream().map(PaymentRefundConverter::toModel).toList(),
                page.getTotal());
    }
}
