package com.lemnt.pay.domain.paymentrefund.gateway;

import com.lemnt.common.domain.model.PageResult;
import com.lemnt.pay.domain.paymentrefund.model.PaymentRefund;
import com.lemnt.pay.domain.paymentrefund.model.PaymentRefundFilter;
import com.lemnt.pay.domain.paymentrefund.model.PaymentRefundOrderTotal;
import com.lemnt.pay.domain.paymentrefund.model.PaymentRefundTotal;

import java.math.BigDecimal;
import java.util.List;

/** 支付退款表存储接口。 */
public interface PaymentRefundGateway {
    /** 统计真实成功退款笔数与金额，不把待退款或售后申请算作已退款。 */
    PaymentRefundTotal total(String orderNo);

    List<PaymentRefundOrderTotal> totalsByOrder(
            String afterOrderNo, int limit, List<String> orderNos);

    /** 统计原支付占用或已成功退款金额，排除当前交易。 */
    BigDecimal totalAmount(String paymentNo, String excludedRefundNo, boolean successOnly);

    /** 按退款交易编号查询。 */
    PaymentRefund find(String refundNo);

    /** 按原退款单号逐批查找待确认的渠道退款。 */
    List<PaymentRefund> waitingForQuery(String afterRefundNo, int limit);

    /** 按售后单查询唯一的退款交易。 */
    PaymentRefund findByAfterSaleNo(String afterSaleNo);

    /** 保存首次退款交易，调用方持有本库原支付行锁。 */
    void save(PaymentRefund refund);

    /** 封存明确关闭的原充值退款尝试，保留原流水及通知目标，在同一事务写入新尝试。 */
    void replaceFailedRecharge(PaymentRefund previous, PaymentRefund next);

    /** 更新未成功交易的渠道处理结果，不允许覆盖成功结果。 */
    boolean updateResult(PaymentRefund refund);

    /** 分页查询退款交易。 */
    PageResult<PaymentRefund> page(PaymentRefundFilter filter);
}
