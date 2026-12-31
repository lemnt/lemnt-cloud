package com.lemnt.promotion.infrastructure.promotion.gateway;

import com.lemnt.common.domain.model.PageResult;
import com.lemnt.promotion.domain.promotion.gateway.CombinationRecordGateway;
import com.lemnt.promotion.domain.promotion.model.CombinationRecord;
import com.lemnt.promotion.domain.promotion.model.CombinationRecordFilter;
import com.lemnt.promotion.infrastructure.promotion.converter.CombinationConverter;
import com.lemnt.promotion.infrastructure.promotion.dataobject.CombinationRecordDO;
import com.lemnt.promotion.infrastructure.promotion.mapper.CombinationRecordMapper;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 拼团记录仅操作记录表，成团人数串行更新依赖行锁。
 */
@Component
@RequiredArgsConstructor
public class CombinationRecordGatewayImpl implements CombinationRecordGateway {
    private final CombinationRecordMapper mapper;

    @Override
    public java.util.Map<Long, Integer> policyCounts(java.util.Set<Long> headIds) {
        if (headIds.isEmpty()) return java.util.Map.of();
        return mapper.policyCounts(headIds).stream().collect(java.util.stream.Collectors.toMap(
                CombinationRecordMapper.PolicyCount::headId, CombinationRecordMapper.PolicyCount::realCount));
    }

    @Override
    public boolean combinationFulfillable(Long memberId, Long activityId, Long orderId, Long recordId) {
        return mapper.combinationFulfillable(memberId, activityId, orderId, recordId);
    }

    @Override
    public void enqueueExpired(CombinationRecord row, Long headId) {
        if (row.userId()!=null && row.userId()>0 && row.orderId()!=null && row.orderId()>0 && row.userCount()>0) {
            if(mapper.enqueueExpired(row.id(),headId,row.activityId(),row.userId(),row.orderId())!=1)
                throw new IllegalStateException("未写入失败团售后意向");
        }
    }

    @Override
    public java.util.Map<Long,String> refundStates(java.util.Set<Long> ids) {
        if (ids.isEmpty()) return java.util.Map.of();
        return mapper.refundStates(ids).stream().collect(java.util.stream.Collectors.toMap(
                CombinationRecordMapper.RefundState::recordId, CombinationRecordMapper.RefundState::state));
    }

    @Override
    public String refundState(Long recordId, Long memberId) { return mapper.refundState(recordId,memberId); }

    @Override
    public CombinationRecord find(Long id) {
        return CombinationConverter.model(mapper.selectById(id));
    }

    @Override
    public CombinationRecord participation(Long memberId, Long activityId, Long orderId) {
        if (memberId == null || activityId == null || orderId == null) return null;
        return CombinationConverter.model(mapper.selectOne(Wrappers.<CombinationRecordDO>lambdaQuery()
                .eq(CombinationRecordDO::getOrderId, orderId)
                .eq(CombinationRecordDO::getUserId, memberId)
                .eq(CombinationRecordDO::getActivityId, activityId)));
    }

    @Override
    public CombinationRecord lockById(Long id) {
        return CombinationConverter.model(mapper.lockById(id));
    }

    /** 只同步有效成员的团长和人数，保留订单绑定、成交价与原到期时间。 */
    @Override
    public boolean regroup(Long id, Long headId, int userCount) {
        return mapper.update(
                        null,
                        Wrappers.<CombinationRecordDO>lambdaUpdate()
                                .eq(CombinationRecordDO::getId, id)
                                .in(CombinationRecordDO::getStatus, 0, CombinationRecord.RESERVED)
                                .set(CombinationRecordDO::getHeadId, headId)
                                .set(CombinationRecordDO::getUserCount, userCount))
                == 1;
    }

    @Override
    public CombinationRecord save(CombinationRecord value) {
        var row = CombinationConverter.row(value);
        if (row.getId() == null) {
            mapper.insert(row);
        } else {
            mapper.updateById(row);
        }
        return CombinationConverter.model(row);
    }

    @Override
    public boolean finish(
            Long id,
            Integer status,
            Integer userCount,
            Boolean virtualGroup,
            LocalDateTime endTime) {
        return mapper.update(
                        null,
                        Wrappers.<CombinationRecordDO>lambdaUpdate()
                                .eq(CombinationRecordDO::getId, id)
                                .set(CombinationRecordDO::getStatus, status)
                                .set(CombinationRecordDO::getUserCount, userCount)
                                .set(CombinationRecordDO::getVirtualGroup, virtualGroup)
                                .set(CombinationRecordDO::getEndTime, endTime))
                == 1;
    }

    @Override
    public boolean bindOrder(Long id, Long orderId) {
        return mapper.update(
                        null,
                        Wrappers.<CombinationRecordDO>lambdaUpdate()
                                .eq(CombinationRecordDO::getId, id)
                                .set(CombinationRecordDO::getOrderId, orderId))
                == 1;
    }

    @Override
    public PageResult<CombinationRecord> page(CombinationRecordFilter filter) {
        var page =
                mapper.selectPage(
                        new Page<CombinationRecordDO>(filter.pageNum(), filter.pageSize()),
                        Wrappers.<CombinationRecordDO>lambdaQuery()
                                .gt(CombinationRecordDO::getUserId, 0)
                                .ne(CombinationRecordDO::getStatus, CombinationRecord.RESERVED)
                                .apply(filter.spuName() != null, "LOCATE({0}, spu_name) > 0", filter.spuName())
                                .eq(
                                        filter.userId() != null,
                                        CombinationRecordDO::getUserId,
                                        filter.userId())
                                .eq(
                                        filter.activityId() != null,
                                        CombinationRecordDO::getActivityId,
                                        filter.activityId())
                                .eq(
                                        filter.status() != null,
                                        CombinationRecordDO::getStatus,
                                        filter.status())
                                .eq(
                                        filter.headId() != null,
                                        CombinationRecordDO::getHeadId,
                                        filter.headId())
                                .orderByDesc(CombinationRecordDO::getId));
        return PageResult.of(
                page.getRecords().stream().map(CombinationConverter::model).toList(),
                page.getTotal());
    }

    @Override
    public List<CombinationRecord> byHeadId(Long headId) {
        // 退团记录的人数清零，仅保留在本人历史中。整团过期时仍可查看原班成员。
        return mapper
                .selectList(
                        Wrappers.<CombinationRecordDO>lambdaQuery()
                                .eq(CombinationRecordDO::getHeadId, headId)
                                .gt(CombinationRecordDO::getUserCount, 0)
                                .orderByAsc(CombinationRecordDO::getId))
                .stream()
                .map(CombinationConverter::model)
                .toList();
    }

    @Override
    public List<CombinationRecord> reservedByHeadId(Long headId) {
        return mapper.selectList(Wrappers.<CombinationRecordDO>lambdaQuery()
                .eq(CombinationRecordDO::getHeadId, headId)
                .eq(CombinationRecordDO::getStatus, CombinationRecord.RESERVED)
                .orderByAsc(CombinationRecordDO::getId))
                .stream().map(CombinationConverter::model).toList();
    }

    @Override
    public boolean activate(Long id) {
        return mapper.update(null, Wrappers.<CombinationRecordDO>lambdaUpdate()
                .eq(CombinationRecordDO::getId, id)
                .eq(CombinationRecordDO::getStatus, CombinationRecord.RESERVED)
                .set(CombinationRecordDO::getStatus, 0)
                .set(CombinationRecordDO::getUserCount, 1)) == 1;
    }

    @Override
    public boolean deleteReserved(Long id, Long orderId) {
        return mapper.delete(Wrappers.<CombinationRecordDO>lambdaQuery()
                .eq(CombinationRecordDO::getId, id)
                .eq(CombinationRecordDO::getOrderId, orderId)
                .eq(CombinationRecordDO::getStatus, CombinationRecord.RESERVED)) == 1;
    }

    @Override
    public boolean hasLiveRecords(Long activityId) {
        return mapper.selectCount(Wrappers.<CombinationRecordDO>lambdaQuery()
                .eq(CombinationRecordDO::getActivityId, activityId)
                .in(CombinationRecordDO::getStatus, 0, CombinationRecord.RESERVED)) > 0;
    }

    @Override
    public List<CombinationRecord> byUserAndActivity(Long userId, Long activityId) {
        return mapper
                .selectList(
                        Wrappers.<CombinationRecordDO>lambdaQuery()
                                .eq(CombinationRecordDO::getUserId, userId)
                                .eq(CombinationRecordDO::getActivityId, activityId)
                                .orderByDesc(CombinationRecordDO::getId))
                .stream()
                .map(CombinationConverter::model)
                .toList();
    }

    @Override
    public CombinationRecord inProgressHead(Long headId) {
        return CombinationConverter.model(
                mapper.selectOne(
                        Wrappers.<CombinationRecordDO>lambdaQuery()
                                .eq(CombinationRecordDO::getId, headId)
                                .eq(CombinationRecordDO::getHeadId, CombinationRecord.HEAD_ID_GROUP)
                                .eq(CombinationRecordDO::getStatus, 0)));
    }

    @Override
    public List<CombinationRecord> expiredHeads(LocalDateTime now) {
        return mapper
                .selectList(
                        Wrappers.<CombinationRecordDO>lambdaQuery()
                                .eq(CombinationRecordDO::getHeadId, CombinationRecord.HEAD_ID_GROUP)
                                .eq(CombinationRecordDO::getStatus, 0)
                                .lt(CombinationRecordDO::getExpireTime, now)
                                .orderByAsc(CombinationRecordDO::getId))
                .stream()
                .map(CombinationConverter::model)
                .toList();
    }

    @Override
    public List<CombinationRecord> latest(int count) {
        var page =
                mapper.selectPage(
                        new Page<CombinationRecordDO>(1, count),
                        Wrappers.<CombinationRecordDO>lambdaQuery()
                                .gt(CombinationRecordDO::getUserId, 0)
                                .gt(CombinationRecordDO::getUserId, 0)
                                .ne(CombinationRecordDO::getStatus, CombinationRecord.RESERVED)
                                .gt(CombinationRecordDO::getUserCount, 0)
                                .orderByDesc(CombinationRecordDO::getId));
        return page.getRecords().stream().map(CombinationConverter::model).toList();
    }

    @Override
    public long userCount() {
        return mapper.distinctParticipantCount();
    }

    @Override
    public long successCount(Long activityId) {
        return mapper.selectCount(
                Wrappers.<CombinationRecordDO>lambdaQuery()
                        .eq(CombinationRecordDO::getActivityId, activityId)
                        .eq(CombinationRecordDO::getHeadId, CombinationRecord.HEAD_ID_GROUP)
                        .eq(CombinationRecordDO::getStatus, 1));
    }
}
