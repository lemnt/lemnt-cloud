package com.lemnt.promotion.application.coupon.qry;

import java.io.Serializable;

public record CouponBatchIssueQry(Long operatorId, String requestNo) implements Serializable {}
