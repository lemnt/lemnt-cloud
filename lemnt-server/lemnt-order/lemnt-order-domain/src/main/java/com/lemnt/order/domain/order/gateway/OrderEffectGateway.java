package com.lemnt.order.domain.order.gateway;

import com.lemnt.order.domain.aftersale.model.AfterSale;
import com.lemnt.order.domain.order.model.TradeOrder;

/**
 * 订单生命周期对其他域的同步影响边界。
 *
 * <p>替代原先的本地事务消息投递：支付、关单、售后完成后，由订单在**同一事务内**依次调用
 * 营销、商品、会员三个服务的远程接口，与源侧（芋道）同事务直调其他模块 API 的做法一致。
 *
 * <p>代价必须知晓：远程调用已生效而本地事务随后回滚时，远端不会回滚，可能出现
 * 「订单未支付但积分已发放」的脏数据。源侧同库不存在该问题，本项目拆库后由本约束承担。
 * 被调方均以业务编号幂等（券与活动按订单号、销量按预占行 {@code sales_recorded}、
 * 会员按权益快照），因此同一订单重复调用不会重复计数。
 */
public interface OrderEffectGateway {

    /**
     * 支付成功：核销券与活动、确认销量、发放积分与成长值。
     */
    void paid(TradeOrder order);

    /**
     * 订单关闭：释放冻结的券与活动、取消库存预占、返还已抵扣积分。
     */
    void closed(TradeOrder order);

    /**
     * 售后退款成功：按冻结事实返还资源、退回库存并冲减积分与成长值。
     *
     * @param afterSale 售后单，携带审核时冻结的数量、金额与积分结果
     * @param order 原订单
     * @param full 该订单是否已全部退完
     */
    void afterSaleCompleted(AfterSale afterSale, TradeOrder order, boolean full);
}
