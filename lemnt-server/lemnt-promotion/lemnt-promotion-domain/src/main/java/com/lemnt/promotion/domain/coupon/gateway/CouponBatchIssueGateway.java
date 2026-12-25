package com.lemnt.promotion.domain.coupon.gateway;

import com.lemnt.promotion.domain.coupon.model.CouponBatchIssueRecord;

/** 以后台操作员与请求编号唯一标识批次。 */
public interface CouponBatchIssueGateway {
    void createIfAbsent(CouponBatchIssueRecord record);

    CouponBatchIssueRecord lock(Long operatorId, String requestNo);

    CouponBatchIssueRecord find(Long operatorId, String requestNo);

    void saveOutcomes(CouponBatchIssueRecord record);
}
