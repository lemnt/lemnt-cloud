package com.lemnt.promotion.domain.promotion.gateway;

import com.lemnt.common.domain.model.PageResult;
import com.lemnt.promotion.domain.promotion.model.CombinationRecord;
import com.lemnt.promotion.domain.promotion.model.CombinationRecordFilter;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 拼团记录存储契约。
 */
public interface CombinationRecordGateway {
    java.util.Map<Long, Integer> policyCounts(java.util.Set<Long> headIds);

    boolean combinationFulfillable(Long memberId, Long activityId, Long orderId, Long recordId);

    void enqueueExpired(CombinationRecord participant, Long headId);

    java.util.Map<Long,String> refundStates(java.util.Set<Long> recordIds);

    String refundState(Long recordId, Long memberId);

    CombinationRecord find(Long id);

    CombinationRecord participation(Long memberId, Long activityId, Long orderId);

    /**
     * 锁定团长记录，串行更新成团人数。
     */
    CombinationRecord lockById(Long id);

    CombinationRecord save(CombinationRecord value);

    /** 持有原团长锁时迁移或保留进行中的团员，团长自身的 headId 为 0。 */
    boolean regroup(Long id, Long headId, int userCount);

    /**
     * 只更新状态、人数、结束时间和虚拟成团标记。
     */
    boolean finish(
            Long id,
            Integer status,
            Integer userCount,
            Boolean virtualGroup,
            LocalDateTime endTime);

    /**
     * 只更新订单号。
     */
    boolean bindOrder(Long id, Long orderId);

    PageResult<CombinationRecord> page(CombinationRecordFilter filter);

    List<CombinationRecord> byHeadId(Long headId);

    List<CombinationRecord> reservedByHeadId(Long headId);

    /** 激活原订单冻结的席位，只能由待付阶段进入已付进行中。 */
    boolean activate(Long id);

    boolean deleteReserved(Long id, Long orderId);

    boolean hasLiveRecords(Long activityId);

    List<CombinationRecord> byUserAndActivity(Long userId, Long activityId);

    /**
     * 查询该团进行中的团长记录。
     */
    CombinationRecord inProgressHead(Long headId);

    /**
     * 查询过期的进行中团长记录。
     */
    List<CombinationRecord> expiredHeads(LocalDateTime now);

    /**
     * 最新参团头像。
     */
    List<CombinationRecord> latest(int count);

    /**
     * 参团用户总数。
     */
    long userCount();

    /**
     * 活动已成团数量（仅团长记录）。
     */
    long successCount(Long activityId);
}
