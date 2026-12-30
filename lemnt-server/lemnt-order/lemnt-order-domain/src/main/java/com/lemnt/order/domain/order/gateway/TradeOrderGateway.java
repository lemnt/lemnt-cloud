package com.lemnt.order.domain.order.gateway;

import com.lemnt.order.domain.fulfillment.model.FulfillmentFilter;
import com.lemnt.order.domain.fulfillment.model.OrderPage;
import com.lemnt.order.domain.order.model.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** TradeOrder 表领域存储接口。 */
public interface TradeOrderGateway {
    /** 按精确订单号或全部订单统计数量与应付金额。 */
    OrderTotal total(String orderNo);

    /** 订单列表同口径全量汇总，分页参数不参与统计。 */
    OrderTotal totalFiltered(FulfillmentFilter filter);

    /** 同一查询观察当前待发货、待自提和待审核业务状态。 */
    OrderWorkload workload();

    /** 读取后台备注，不修改财务或履约状态。 */
    String remark(String orderNo);

    /** 修改后台备注，支持空字符串清除。 */
    boolean updateRemark(String orderNo, String remark);

    /** 查询订单。 */
    OrderPage orders(FulfillmentFilter filter);

    /** 后台列表完整筛选状态分组。 */
    List<OrderStatusCount> adminStatusCounts(FulfillmentFilter filter);

    /** 按状态与评价状态统计会员本人订单数量。 */
    List<OrderStatusCount> memberStatusCounts(Long memberId);

    /** 数据库当前时间。 */
    LocalDateTime databaseNow();

    /** 状态变更状态。 */
    boolean transitionStatus(String orderNo, String expectedStatus, String targetStatus);

    /** 订单行锁内读取原支付准备所冻结的应付金额。 */
    BigDecimal paymentPreparedAmount(String orderNo);

    /** 首次发起支付时冻结金额，原快照不可覆盖。 */
    boolean freezePaymentAmount(String orderNo, BigDecimal amount);

    /** 查询已核验的原支付资金单号，历史未记录及零元订单为空。 */
    String confirmedPaymentNo(String orderNo);

    /** 与 PAID 状态同时保存资金单号，使用原订单锁和原应付金额核验。 */
    boolean confirmPayment(String orderNo, String paymentNo, BigDecimal amount,
            String paymentChannel, LocalDateTime paymentBookedAt);

    /** 后台调价：仅把原金额改为新金额，调用方持有订单行锁。 */
    boolean updateTotalAmount(String orderNo, BigDecimal expected, BigDecimal next);

    /** 后台改址：仅未发货快递单可更新收件快照。 */
    boolean updateAddress(
            String orderNo,
            String receiverName,
            String receiverMobile,
            Long receiverAreaId,
            String receiverDetailAddress);

    /** 同时确认收货状态和真实收货时间，调用方持有订单锁。 */
    boolean completeReceipt(String orderNo, LocalDateTime receivedAt);

    /** 将已支付订单标记为自提，写入门店和核销码。 */
    boolean assignPickUp(String orderNo, Long storeId, String verifyCode);

    /** 按核销码读取订单主体。 */
    TradeOrder findHeaderByPickUpCode(String verifyCode);

    /** 自提核销完成订单，调用方已持有订单锁。 */
    boolean completePickUp(String orderNo, LocalDateTime time);

    /** 有界扫描及持锁后重新核验到期条件。 */
    List<String> commentExpired(LocalDateTime cutoff, int limit);

    boolean commentExpired(String orderNo, LocalDateTime cutoff);

    /** 查找库存预留中且按创建时间筛选之前。 */
    List<TradeOrder> findReservingCreatedBefore(LocalDateTime deadline, long afterId, int limit);

    /** 查找待处理支付创建时间之前。 */
    List<TradeOrder> findPendingPaymentCreatedBefore(
            LocalDateTime deadline, long afterId, int limit);

    /** 调用方已持有订单锁，保存真实评价汇总状态。 */
    boolean updateCommentState(OrderCommentState value);

    /** 保存订单主体，明细由应用层编排。 */
    TradeOrder saveHeader(TradeOrder order);

    /** 按真实数值主键仅查询业务订单号，不读取收件人信息。 */
    String orderNoById(Long orderId);

    /** 读取订单主体。 */
    TradeOrder findHeader(String orderNo);

    /** Same original row read once; legacy null must not turn into a confirmed no-gift promise. */
    record ResourceHeader(TradeOrder order, boolean giftCountsKnown) {}

    ResourceHeader findResourceHeader(String orderNo);

    /** 锁定订单主体。 */
    TradeOrder lockHeader(String orderNo);

    /** 支付权益和分佣是否已处理。 */
    boolean paidEffectsApplied(String orderNo);

    /** 在订单锁内记录支付后处理完成时间。 */
    void markPaidEffectsApplied(String orderNo);
}
