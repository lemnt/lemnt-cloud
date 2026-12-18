package com.lemnt.order.domain.order.model;

/** 事务消息只携带业务编号及本次售后是否全退，金额、数量由消费者回读冻结事实。 */
public record OrderEvent(Type type, String orderNo, String refundNo, boolean full) {
    public enum Type {
        PAID,
        CLOSED,
        REFUNDED
    }

    /** 零元单与普通支付共用支付后处理。 */
    public static OrderEvent paid(String no) {
        return new OrderEvent(Type.PAID, no, null, false);
    }

    /** 订单关闭后才允许释放预占。 */
    public static OrderEvent closed(String no) {
        return new OrderEvent(Type.CLOSED, no, null, false);
    }

    /** 保留本笔退款完成时的全退判定，避免部分退款迟到时误退券。 */
    public static OrderEvent refunded(String no, String refundNo, boolean full) {
        return new OrderEvent(Type.REFUNDED, no, refundNo, full);
    }
}
