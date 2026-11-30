package com.lemnt.member.domain.member.gateway;

/**
 * 订单会员权益处理流水。
 *
 * <p>积分与经验资产流水只在数值变动时写入，零赠送零抵扣的订单不会产生资产行，
 * 因此权益是否处理必须由本流水判定，不能从资产表推导。摘要计算在实现侧完成。
 */
public interface MemberBenefitReceiptGateway {

    /**
     * 记录一次权益处理；重复且内容一致时静默返回，内容不一致时抛异常。
     *
     * @return true 表示本次为首次记录，false 表示此前已处理过
     */
    boolean record(String orderNo, String bizKey, String action, String snapshot);

    /**
     * 按业务键判断动作是否已处理，供上游幂等探针使用。
     */
    boolean exists(String bizKey, String action);
}
