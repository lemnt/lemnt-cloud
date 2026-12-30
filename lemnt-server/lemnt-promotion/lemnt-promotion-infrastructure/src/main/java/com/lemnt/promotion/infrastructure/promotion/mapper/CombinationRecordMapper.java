package com.lemnt.promotion.infrastructure.promotion.mapper;

import com.lemnt.promotion.infrastructure.promotion.dataobject.CombinationRecordDO;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

/**
 * 拼团记录表 CRUD 及成团人数串行更新行锁。
 */
@Mapper
public interface CombinationRecordMapper extends BaseMapper<CombinationRecordDO> {

    /**
     * 锁定拼团记录。
     */
    CombinationRecordDO lockById(Long id);

    /** 真实参团人数按会员去重，不包含待付、退团及历史虚拟席位。 */
    long distinctParticipantCount();

    int enqueueExpired(Long recordId, Long headId, Long activityId, Long memberId, Long orderId);

    String refundState(Long recordId, Long memberId);

    record RefundState(Long recordId, String state) {}
    java.util.List<RefundState> refundStates(@org.apache.ibatis.annotations.Param("ids") java.util.Set<Long> ids);

    record PolicyCount(Long headId, Integer realCount) {}

    java.util.List<PolicyCount> policyCounts(@org.apache.ibatis.annotations.Param("ids") java.util.Set<Long> ids);

    boolean combinationFulfillable(Long memberId, Long activityId, Long orderId, Long recordId);
}
