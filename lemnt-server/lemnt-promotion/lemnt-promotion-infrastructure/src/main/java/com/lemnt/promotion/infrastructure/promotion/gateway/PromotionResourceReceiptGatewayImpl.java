package com.lemnt.promotion.infrastructure.promotion.gateway;

import com.lemnt.promotion.domain.promotion.gateway.PromotionResourceReceiptGateway;
import com.lemnt.promotion.infrastructure.promotion.dataobject.ResourceActionDO;
import com.lemnt.promotion.infrastructure.promotion.mapper.ResourceActionMapper;

import com.baomidou.lock.LockTemplate;
import com.baomidou.lock.executor.RedissonLockExecutor;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;

/**
 * 资源动作流水实现。
 *
 * <p>并发下先查后插可能同时通过，因此以唯一键冲突为准：冲突后重查并比对快照哈希，
 * 内容一致视为重复调用静默返回，不一致说明订单资源事实已变化，拒绝写入。
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class PromotionResourceReceiptGatewayImpl implements PromotionResourceReceiptGateway {

    private final ResourceActionMapper resourceActionMapper;
    private final LockTemplate locks;

    @Override
    public void lockOrder(String orderNo, String snapshot) {
        if (!TransactionSynchronizationManager.isActualTransactionActive()
                || !TransactionSynchronizationManager.isSynchronizationActive()) {
            throw new IllegalStateException("营销资源锁必须在事务内获取");
        }
        // 已有 FENCE 只锁记录，避免重复插入时的间隙锁与同单 AFTER_SALE 插入互相等待。
        if (resourceActionMapper.lockFence(orderNo) != null) return;

        // 新单或历史单缺少 FENCE 时，串行创建并持锁到提交或回滚，避免多方同时等待唯一键插入。
        String key = "lemnt:promotion:fence:" + orderNo.trim().toUpperCase(Locale.ROOT);
        var lock = locks.lock(key, -1, 3000, RedissonLockExecutor.class);
        if (lock == null) throw new IllegalStateException("营销资源初始化中，请稍后重试");
        TransactionSynchronizationManager.registerSynchronization(
                new TransactionSynchronization() {
                    @Override
                    public void afterCompletion(int status) {
                        if (!locks.releaseLock(lock)) log.warn("营销资源创建锁释放失败，订单 {}", orderNo);
                    }
                });
        // 等待期间其他事务可能已提交。重新加行锁，保留原指纹供后续快照校验。
        if (resourceActionMapper.lockFence(orderNo) == null) {
            resourceActionMapper.insert(
                    new ResourceActionDO()
                            .setOrderNo(orderNo)
                            .setBizKey(orderNo)
                            .setAction("FENCE")
                            .setSnapshotHash(digest(snapshot)));
        }
    }

    @Override
    public void record(String orderNo, String bizKey, String action, String snapshot) {
        String snapshotHash = digest(snapshot);
        if (exists(orderNo, bizKey, action)) {
            requireSameHash(orderNo, bizKey, action, snapshotHash);
            return;
        }
        try {
            resourceActionMapper.insert(
                    new ResourceActionDO()
                            .setOrderNo(orderNo)
                            .setBizKey(bizKey)
                            .setAction(action)
                            .setSnapshotHash(snapshotHash));
        } catch (DuplicateKeyException conflict) {
            requireSameHash(orderNo, bizKey, action, snapshotHash);
        }
    }

    @Override
    public boolean exists(String orderNo, String bizKey, String action) {
        return resourceActionMapper.selectCount(
                        Wrappers.<ResourceActionDO>lambdaQuery()
                                .eq(ResourceActionDO::getOrderNo, orderNo)
                                .eq(ResourceActionDO::getBizKey, bizKey)
                                .eq(ResourceActionDO::getAction, action))
                > 0;
    }

    @Override
    public void matchSnapshot(String orderNo, String snapshot) {
        String snapshotHash = digest(snapshot);
        var first =
                resourceActionMapper.selectOne(
                        Wrappers.<ResourceActionDO>lambdaQuery()
                                .eq(ResourceActionDO::getOrderNo, orderNo)
                                .orderByAsc(ResourceActionDO::getId)
                                .last("LIMIT 1"));
        if (first != null && !snapshotHash.equals(first.getSnapshotHash())) {
            throw new IllegalStateException("订单资源快照与原记录不一致，拒绝迟到或篡改请求");
        }
    }

    @Override
    public boolean existsByBizKey(String bizKey, String action) {
        return resourceActionMapper.selectCount(
                        Wrappers.<ResourceActionDO>lambdaQuery()
                                .eq(ResourceActionDO::getBizKey, bizKey)
                                .eq(ResourceActionDO::getAction, action))
                > 0;
    }

    /** 规范化摘要，仅用于一致性判定，不作为业务标识对外暴露。 */
    private String digest(String snapshot) {
        try {
            var md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(snapshot.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException("摘要算法不可用", impossible);
        }
    }

    private void requireSameHash(
            String orderNo, String bizKey, String action, String snapshotHash) {
        var row =
                resourceActionMapper.selectOne(
                        Wrappers.<ResourceActionDO>lambdaQuery()
                                .eq(ResourceActionDO::getOrderNo, orderNo)
                                .eq(ResourceActionDO::getBizKey, bizKey)
                                .eq(ResourceActionDO::getAction, action)
                                .last("LIMIT 1"));
        if (row != null && !snapshotHash.equals(row.getSnapshotHash())) {
            throw new IllegalStateException("订单资源快照与原记录不一致，拒绝迟到或篡改请求");
        }
    }
}
