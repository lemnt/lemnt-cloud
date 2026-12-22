package com.lemnt.order.domain.payment.gateway;

import com.lemnt.order.domain.payment.model.PaymentRecord;

import java.util.List;

/**
 * 只读取pay资金事实，不能跨库更新或创建支付。
 */
public interface TradePaymentGateway {
    List<PaymentRecord> findByOrderNo(String orderNo);

    PaymentRecord findByPaymentNo(String paymentNo);

    /** 校验主单选定的支付流水，拒绝待对账资金。 */
    boolean confirmed(String orderNo, String paymentNo);

    /** 只接受支付主单已终态关闭、未选定收款流水的事实。 */
    boolean closedUnpaid(String orderNo);
}
