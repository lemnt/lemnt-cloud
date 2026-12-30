package com.lemnt.pay.application.paymentrefund.executor;

import com.lemnt.common.domain.model.PageResult;
import com.lemnt.pay.application.paymentrefund.converter.PaymentRefundDTOConverter;
import com.lemnt.pay.application.paymentrefund.dto.PaymentRefundDTO;
import com.lemnt.pay.application.paymentrefund.qry.PaymentRefundPageQry;
import com.lemnt.pay.domain.channel.model.PaymentChannel;
import com.lemnt.pay.domain.payment.model.PaymentRules;
import com.lemnt.pay.domain.paymentrefund.gateway.PaymentRefundGateway;
import com.lemnt.pay.domain.paymentrefund.model.PaymentRefundFilter;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

import java.util.Set;

/** 支付退款管理查询执行器。 */
@Component
@RequiredArgsConstructor
public class PaymentRefundPageQueryExe {
    private final PaymentRefundGateway gateway;

    /** 按精确条件分页查询，不返回内部通知标识。 */
    public PageResult<PaymentRefundDTO> execute(PaymentRefundPageQry query) {
        if (query == null
                || query.pageNum() < 1
                || query.pageNum() > 1000000
                || query.pageSize() < 1
                || query.pageSize() > 100) {
            throw new IllegalArgumentException("分页参数不合法");
        }
        String afterSaleNo = text(query.afterSaleNo(), 40);
        String paymentNo = text(query.paymentNo(), 40);
        String status = text(query.status(), 20);
        if (status != null && !Set.of("WAITING", "SUCCESS", "FAILED").contains(status)) {
            throw new IllegalArgumentException("状态参数不合法");
        }
        String channel = text(query.channel(), 32);
        if (channel != null) {
            PaymentChannel.valueOf(channel);
        }
        var page =
                gateway.page(
                        new PaymentRefundFilter(
                                afterSaleNo,
                                paymentNo,
                                status,
                                query.pageNum(),
                                query.pageSize(),
                                text(query.refundNo(), 40),
                                text(query.orderNo(), 40),
                                channel));
        return PageResult.of(
                page.getRecords().stream().map(PaymentRefundDTOConverter::toDTO).toList(),
                page.getTotal());
    }

    private String text(String value, int max) {
        return value == null || value.isBlank() ? null : PaymentRules.text(value, max);
    }
}
