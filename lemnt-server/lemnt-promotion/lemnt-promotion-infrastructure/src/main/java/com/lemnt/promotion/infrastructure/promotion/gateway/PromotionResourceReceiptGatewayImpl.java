package com.lemnt.promotion.infrastructure.promotion.gateway;

import com.lemnt.promotion.domain.promotion.gateway.PromotionResourceReceiptGateway;
import com.lemnt.promotion.infrastructure.promotion.dataobject.ResourceActionDO;
import com.lemnt.promotion.infrastructure.promotion.mapper.ResourceActionMapper;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

/**
 * 资源动作流水实现。
 *
 * <p>并发下先查后插可能同时通过，因此以唯一键冲突为准：冲突后重查并比对快照哈希，
 * 内容一致视为重复调用静默返回，不一致说明订单资源事实已变化，拒绝写入。
 */
@Component
@RequiredArgsConstructor
public class PromotionResourceReceiptGatewayImpl implements PromotionResourceReceiptGateway {

    private final ResourceActionMapper resourceActionMapper;

    @Override
    public void lockOrder(String orderNo, String snapshot) {
        resourceActionMapper.lockOrder(orderNo, digest(snapshot));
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
