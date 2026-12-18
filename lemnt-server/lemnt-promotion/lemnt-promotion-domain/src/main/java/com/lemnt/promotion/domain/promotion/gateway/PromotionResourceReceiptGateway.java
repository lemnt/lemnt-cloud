package com.lemnt.promotion.domain.promotion.gateway;

/**
 * 订单营销资源动作流水。
 *
 * <p>承担三件事：动作幂等（同订单同动作只记一次）、状态查询（资源处于锁定、核销还是已释放）、
 * 以及迟到请求防护（同一订单的资源快照内容变化时拒绝）。快照摘要由实现侧计算，
 * 领域与应用层不接触哈希细节。
 */
public interface PromotionResourceReceiptGateway {

    /** 以订单号串行化首次冻结、迟到释放和重复消费，持锁至本地事务结束。 */
    void lockOrder(String orderNo, String snapshot);

    /**
     * 记录一次资源动作；已存在且内容一致时静默返回，内容不一致时抛异常。
     *
     * @param orderNo 交易订单业务编号
     * @param bizKey 动作业务键，订单级动作传订单号，售后动作传售后单号
     * @param action 动作名：LOCK、PAID、ROLLBACK、AFTER_SALE
     * @param snapshot 资源快照原文，用于计算一致性摘要
     */
    void record(String orderNo, String bizKey, String action, String snapshot);

    /**
     * 判断订单级动作是否已记录。
     */
    boolean exists(String orderNo, String bizKey, String action);

    /**
     * 仅按业务键判断动作是否已记录，用于售后单维度的返还探测。
     */
    boolean existsByBizKey(String bizKey, String action);

    /**
     * 校验该订单已有动作的资源快照与本次一致；无历史记录时直接通过。
     */
    void matchSnapshot(String orderNo, String snapshot);
}
