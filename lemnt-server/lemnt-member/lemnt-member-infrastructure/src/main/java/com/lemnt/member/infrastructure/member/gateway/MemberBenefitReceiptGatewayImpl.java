package com.lemnt.member.infrastructure.member.gateway;

import com.lemnt.member.domain.member.gateway.MemberBenefitReceiptGateway;
import com.lemnt.member.infrastructure.member.dataobject.BenefitActionDO;
import com.lemnt.member.infrastructure.member.mapper.BenefitActionMapper;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

/**
 * 权益处理流水实现。
 *
 * <p>并发下先查后插可能同时通过，因此以唯一键冲突为准：冲突后重查并比对摘要，
 * 一致说明是重复调用返回 false，不一致说明订单事实已变化，拒绝写入。
 */
@Component
@RequiredArgsConstructor
public class MemberBenefitReceiptGatewayImpl implements MemberBenefitReceiptGateway {

    private final BenefitActionMapper benefitActionMapper;

    @Override
    public boolean record(String orderNo, String bizKey, String action, String snapshot) {
        String hash = digest(snapshot);
        if (existsByAll(orderNo, bizKey, action, hash)) return false;
        try {
            benefitActionMapper.insert(
                    new BenefitActionDO()
                            .setOrderNo(orderNo)
                            .setBizKey(bizKey)
                            .setAction(action)
                            .setSnapshotHash(hash));
            return true;
        } catch (DuplicateKeyException conflict) {
            requireSameHash(orderNo, bizKey, action, hash);
            return false;
        }
    }

    @Override
    public boolean exists(String bizKey, String action) {
        return benefitActionMapper.selectCount(
                        Wrappers.<BenefitActionDO>lambdaQuery()
                                .eq(BenefitActionDO::getBizKey, bizKey)
                                .eq(BenefitActionDO::getAction, action))
                > 0;
    }

    private boolean existsByAll(String orderNo, String bizKey, String action, String hash) {
        var row =
                benefitActionMapper.selectOne(
                        Wrappers.<BenefitActionDO>lambdaQuery()
                                .eq(BenefitActionDO::getOrderNo, orderNo)
                                .eq(BenefitActionDO::getBizKey, bizKey)
                                .eq(BenefitActionDO::getAction, action)
                                .last("LIMIT 1"));
        if (row == null) return false;
        if (!hash.equals(row.getSnapshotHash())) {
            throw new IllegalStateException("订单权益事实与原记录不一致，拒绝迟到或篡改请求");
        }
        return true;
    }

    private void requireSameHash(String orderNo, String bizKey, String action, String hash) {
        var row =
                benefitActionMapper.selectOne(
                        Wrappers.<BenefitActionDO>lambdaQuery()
                                .eq(BenefitActionDO::getOrderNo, orderNo)
                                .eq(BenefitActionDO::getBizKey, bizKey)
                                .eq(BenefitActionDO::getAction, action)
                                .last("LIMIT 1"));
        if (row != null && !hash.equals(row.getSnapshotHash())) {
            throw new IllegalStateException("订单权益事实与原记录不一致，拒绝迟到或篡改请求");
        }
    }

    private String digest(String snapshot) {
        try {
            var md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(snapshot.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException("摘要算法不可用", impossible);
        }
    }
}
