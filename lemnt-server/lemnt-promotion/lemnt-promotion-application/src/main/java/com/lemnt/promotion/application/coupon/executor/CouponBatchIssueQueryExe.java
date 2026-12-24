package com.lemnt.promotion.application.coupon.executor;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.promotion.application.coupon.dto.CouponBatchIssueDTO;
import com.lemnt.promotion.application.coupon.qry.CouponBatchIssueQry;
import com.lemnt.promotion.domain.coupon.gateway.CouponBatchIssueGateway;
import com.lemnt.promotion.domain.coupon.model.CouponRules;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class CouponBatchIssueQueryExe {
    private final CouponBatchIssueGateway batches;

    public CouponBatchIssueDTO execute(CouponBatchIssueQry qry) {
        CouponRules.id(qry.operatorId());
        if (qry.requestNo() == null
                || !qry.requestNo()
                        .matches("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")) {
            throw new IllegalArgumentException("发券请求编号不合法");
        }
        var batch = batches.find(qry.operatorId(), qry.requestNo());
        if (batch == null) {
            throw new ServiceException("未找到本人发券批次，请核对请求编号或稍后重查", 404);
        }
        return CouponBatchIssueDTO.from(batch);
    }
}
