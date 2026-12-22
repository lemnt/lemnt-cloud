package com.lemnt.member.application.dubbo;

import com.lemnt.member.client.MemberOrderBenefitsClient;
import com.lemnt.member.domain.growth.gateway.MemberPointRecordGateway;
import com.lemnt.member.domain.member.gateway.MemberBenefitReceiptGateway;

import org.apache.dubbo.config.annotation.DubboService;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

/**
 * 只有会员本地业务成功提交后，回执才对外可见。
 */
@DubboService
@RequiredArgsConstructor
@Transactional(rollbackFor = Exception.class)
public class MemberOrderBenefitsClientImpl implements MemberOrderBenefitsClient {
    private final MemberBenefitReceiptGateway receipts;
    private final MemberPointRecordGateway points;

    public boolean paidApplied(String no) {
        return receipts.exists(no, "PAID");
    }

    public boolean refundApplied(String no) {
        return receipts.exists(no, "AFTER_SALE");
    }

    @Override
    public boolean closedApplied(Long memberId, String orderNo) {
        return points.request(memberId, "TRADE_CLOSED", orderNo) != null;
    }
}
