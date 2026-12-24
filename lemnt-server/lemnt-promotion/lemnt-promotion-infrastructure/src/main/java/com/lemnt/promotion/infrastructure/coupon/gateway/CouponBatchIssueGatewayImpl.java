package com.lemnt.promotion.infrastructure.coupon.gateway;

import com.lemnt.promotion.domain.coupon.gateway.CouponBatchIssueGateway;
import com.lemnt.promotion.domain.coupon.model.CouponBatchIssueRecord;
import com.lemnt.promotion.infrastructure.coupon.dataobject.CouponBatchIssueDO;
import com.lemnt.promotion.infrastructure.coupon.mapper.CouponBatchIssueMapper;

import com.alibaba.fastjson2.JSON;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class CouponBatchIssueGatewayImpl implements CouponBatchIssueGateway {
    private final CouponBatchIssueMapper mapper;

    @Override
    public void createIfAbsent(CouponBatchIssueRecord record) {
        mapper.createIfAbsent(toDO(record));
    }

    @Override
    public CouponBatchIssueRecord lock(Long operatorId, String requestNo) {
        return fromDO(mapper.lock(operatorId, requestNo));
    }

    @Override
    public CouponBatchIssueRecord find(Long operatorId, String requestNo) {
        return fromDO(mapper.find(operatorId, requestNo));
    }

    @Override
    public void saveOutcomes(CouponBatchIssueRecord record) {
        if (mapper.saveOutcomes(toDO(record)) != 1) {
            throw new IllegalStateException("发券批次结果未写入");
        }
    }

    private static CouponBatchIssueRecord fromDO(CouponBatchIssueDO row) {
        return row == null
                ? null
                : new CouponBatchIssueRecord(
                        row.getOperatorId(),
                        row.getRequestNo(),
                        row.getTemplateId(),
                        row.getTemplateRuleHash(),
                        JSON.parseArray(row.getMemberIds(), Long.class),
                        row.getQuantity(),
                        JSON.parseArray(row.getOutcomes(), CouponBatchIssueRecord.Outcome.class));
    }

    private static CouponBatchIssueDO toDO(CouponBatchIssueRecord record) {
        var row = new CouponBatchIssueDO();
        row.setOperatorId(record.operatorId());
        row.setRequestNo(record.requestNo());
        row.setTemplateId(record.templateId());
        row.setTemplateRuleHash(record.templateRuleHash());
        row.setMemberIds(JSON.toJSONString(record.memberIds()));
        row.setQuantity(record.quantity());
        row.setOutcomes(JSON.toJSONString(record.outcomes()));
        return row;
    }
}
