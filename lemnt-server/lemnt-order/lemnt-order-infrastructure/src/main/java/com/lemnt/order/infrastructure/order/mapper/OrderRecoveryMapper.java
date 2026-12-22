package com.lemnt.order.infrastructure.order.mapper;

import com.lemnt.order.domain.order.model.RecoveryCandidate;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

/**
 * 有界恢复查询，跨表条件在XML，不读取其他服务的表。
 */
@Mapper
public interface OrderRecoveryMapper {
    List<RecoveryCandidate> pendingPaymentConfirmation(
            @Param("afterId") long afterId, @Param("size") int size);

    List<RecoveryCandidate> pendingPaid(@Param("afterId") long afterId, @Param("size") int size);

    List<RecoveryCandidate> pendingRefunds(@Param("afterId") long afterId, @Param("size") int size);

    List<Long> pendingWithdrawals(@Param("afterId") long afterId, @Param("size") int size);

    /** 核对关单后的库存、营销和积分释放。 */
    List<RecoveryCandidate> closedOrders(@Param("afterId") long afterId, @Param("size") int size);

    /** 按售后号核对退款后权益。 */
    List<RecoveryCandidate> completedRefunds(
            @Param("afterId") long afterId, @Param("size") int size);
}
