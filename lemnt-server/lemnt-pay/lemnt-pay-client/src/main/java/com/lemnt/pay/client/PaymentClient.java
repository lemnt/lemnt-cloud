package com.lemnt.pay.client;

import com.lemnt.pay.client.bo.PaymentPrepayBo;
import com.lemnt.pay.client.bo.PaymentRefundBo;
import com.lemnt.pay.client.dto.PaymentPrepayResultDTO;
import com.lemnt.pay.client.dto.PaymentRefundResultDTO;

/**
 * 可信内部支付资金操作；不拥有订单及售后状态。
 */
public interface PaymentClient {
    PaymentPrepayResultDTO prepay(PaymentPrepayBo input);

    PaymentRefundResultDTO refund(PaymentRefundBo input);

    /**
     * 订单关闭时终止该订单下仍在等待的支付单。
     *
     * <p>按订单号幂等：已关闭或不存在的支付单不再重复处理；已进入成功态的支付单不会被本方法关闭，
     * 需要退款请走 {@link #refund}。
     *
     * @param orderNo 交易订单业务编号
     */
    void close(String orderNo);
}
