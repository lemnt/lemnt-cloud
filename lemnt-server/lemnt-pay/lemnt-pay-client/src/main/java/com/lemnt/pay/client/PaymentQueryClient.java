package com.lemnt.pay.client;

import com.lemnt.pay.client.dto.PaymentRefundOrderTotalDTO;
import com.lemnt.pay.client.dto.PaymentRefundResultDTO;
import com.lemnt.pay.client.dto.PaymentRefundTotalDTO;
import com.lemnt.pay.client.dto.PaymentResultDTO;

import java.util.List;

/** 订单服务核对支付/退款的只读可信接口。 */
public interface PaymentQueryClient {
    PaymentRefundTotalDTO refundTotal(String orderNo);

    /** 查询成功退款汇总：orderNos 为 null 时按业务订单号游标分页，否则仅查询指定订单号， 此时 afterOrderNo 必须为 null。每次最多500个订单。 */
    List<PaymentRefundOrderTotalDTO> refundTotalsByOrder(
            String afterOrderNo, int limit, List<String> orderNos);

    /** 回查与通知统一核验支付主单的成功流水，待对账资金不允许推进履约。 */
    boolean confirmed(String orderNo, String paymentNo);

    List<PaymentResultDTO> findByOrderNo(String orderNo);

    PaymentResultDTO find(String paymentNo);

    PaymentRefundResultDTO refundByAfterSale(String afterSaleNo);

    /** 只接受支付主单已终态关闭、未选定收款流水的事实。 */
    boolean closedUnpaid(String orderNo);
}
