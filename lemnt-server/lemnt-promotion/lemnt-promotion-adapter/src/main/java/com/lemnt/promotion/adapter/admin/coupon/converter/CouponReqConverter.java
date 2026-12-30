package com.lemnt.promotion.adapter.admin.coupon.converter;

import com.lemnt.promotion.adapter.admin.coupon.req.CouponManagementPageReq;
import com.lemnt.promotion.adapter.admin.coupon.req.CouponTemplatePageReq;
import com.lemnt.promotion.application.coupon.qry.CouponTemplatePageQry;
import com.lemnt.promotion.adapter.admin.coupon.req.CouponPublicClaimReq;
import com.lemnt.promotion.adapter.admin.coupon.req.CouponTemplateCreateReq;
import com.lemnt.promotion.adapter.admin.coupon.req.CouponTemplateEnableReq;
import com.lemnt.promotion.adapter.admin.coupon.req.CouponTemplateUpdateReq;
import com.lemnt.promotion.application.coupon.cmd.CouponPublicClaimCmd;
import com.lemnt.promotion.application.coupon.cmd.CouponTemplateCreateCmd;
import com.lemnt.promotion.application.coupon.cmd.CouponTemplateEnableCmd;
import com.lemnt.promotion.application.coupon.cmd.CouponTemplateUpdateCmd;
import com.lemnt.promotion.application.coupon.qry.CouponManagementPageQry;

/**
 * 按业务域转换接口与应用数据。
 */
public final class CouponReqConverter {
    private CouponReqConverter() {}

    public static CouponTemplatePageQry templatePage(CouponTemplatePageReq req) {
        return new CouponTemplatePageQry(
                req.templateId(), req.keyword(), req.kind(), req.takeType(),
                req.enabled(), Boolean.TRUE.equals(req.giftEligible()),
                req.pageNum(), req.pageSize() == null ? 20 : req.pageSize());
    }

    /**
     * 模板。
     */
    public static CouponTemplateCreateCmd template(CouponTemplateCreateReq req) {
        return new CouponTemplateCreateCmd(
                req.code(),
                req.name(),
                req.kind(),
                req.threshold(),
                req.fixedAmount(),
                req.discountPercent(),
                req.discountLimit(),
                req.totalCount(),
                req.validFrom(),
                req.validUntil(),
                req.description(),
                req.takeType() == null ? "ADMIN" : req.takeType(),
                req.takeLimitCount() == null ? 1 : req.takeLimitCount(),
                req.productScope() == null ? "ALL" : req.productScope(),
                req.productScopeValues(),
                req.validityType() == null ? "DATE" : req.validityType(),
                req.fixedStartTerm(),
                req.fixedEndTerm());
    }

    /**
     * 转换模板修改请求。
     */
    public static CouponTemplateUpdateCmd update(Long id, CouponTemplateUpdateReq req) {
        return new CouponTemplateUpdateCmd(
                id,
                req.code(),
                req.name(),
                req.kind(),
                req.threshold(),
                req.fixedAmount(),
                req.discountPercent(),
                req.discountLimit(),
                req.totalCount(),
                req.validFrom(),
                req.validUntil(),
                req.description(),
                req.takeType() == null ? "ADMIN" : req.takeType(),
                req.takeLimitCount() == null ? 1 : req.takeLimitCount(),
                req.productScope() == null ? "ALL" : req.productScope(),
                req.productScopeValues(),
                req.validityType() == null ? "DATE" : req.validityType(),
                req.fixedStartTerm(),
                req.fixedEndTerm());
    }

    /**
     * 启用。
     */
    public static CouponTemplateEnableCmd enable(Long id, CouponTemplateEnableReq req) {
        return new CouponTemplateEnableCmd(id, req.enabled());
    }

    /**
     * 转换公开领取配置命令。
     */
    public static CouponPublicClaimCmd setting(Long t, CouponPublicClaimReq r) {
        return new CouponPublicClaimCmd(t, r.enabled());
    }

    /**
     * 转换独立的后台分页请求。
     */
    public static CouponManagementPageQry page(CouponManagementPageReq req) {
        return new CouponManagementPageQry(
                req.memberId(),
                req.templateId(),
                req.status(),
                req.couponName(),
                req.issuedFrom(),
                req.issuedThrough(),
                req.pageNum() == null ? 1 : req.pageNum(),
                req.pageSize() == null ? 20 : req.pageSize());
    }
}
