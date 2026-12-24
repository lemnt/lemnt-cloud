package com.lemnt.order.infrastructure.brokerage.gateway;

import com.lemnt.member.client.MemberUserClient;
import com.lemnt.order.domain.brokerage.gateway.BrokerageMemberGateway;
import com.lemnt.order.domain.brokerage.model.BrokerageMemberInfo;

import org.apache.dubbo.config.annotation.DubboReference;
import org.springframework.stereotype.Component;

import lombok.extern.slf4j.Slf4j;

/** 通过会员服务读取昵称头像，失败不影响佣金数据。 */
@Component
@Slf4j
public class BrokerageMemberGatewayImpl implements BrokerageMemberGateway {
    @DubboReference(check = false)
    private MemberUserClient memberUserClient;

    @Override
    public BrokerageMemberInfo find(Long memberId) {
        try {
            var member = memberUserClient.getByMemberId(memberId);
            return member == null
                    ? null
                    : new BrokerageMemberInfo(member.id(), member.nickname(), member.avatar());
        } catch (RuntimeException failure) {
            log.warn("分销列表会员资料读取失败，会员编号 {}", memberId, failure);
            return null;
        }
    }
}
