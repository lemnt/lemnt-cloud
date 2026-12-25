package com.lemnt.promotion.application.coupon.cmd;

import java.io.Serializable;
import java.util.List;

/** 每个目标会员发放相同数量，并绑定操作员与已确认模板规则。 */
public record CouponBatchIssueCmd(
        Long operatorId,
        String requestNo,
        Long templateId,
        String templateRuleHash,
        List<Long> memberIds,
        int quantity)
        implements Serializable {}
