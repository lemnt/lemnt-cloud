package com.lemnt.promotion.infrastructure.coupon.dataobject;

import com.baomidou.mybatisplus.annotation.TableName;

import lombok.Data;

/** 后台发券请求及逐会员结果。联合主键通过 Mapper XML 显式处理。 */
@Data
@TableName("promotion_coupon_admin_issue")
public class CouponBatchIssueDO {
    private Long operatorId;
    private String requestNo;
    private Long templateId;
    private String templateRuleHash;
    private String memberIds;
    private Integer quantity;
    private String outcomes;
}
