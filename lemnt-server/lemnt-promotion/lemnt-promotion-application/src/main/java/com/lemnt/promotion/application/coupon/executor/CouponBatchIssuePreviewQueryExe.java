package com.lemnt.promotion.application.coupon.executor;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.promotion.application.coupon.converter.CouponDTOConverter;
import com.lemnt.promotion.application.coupon.dto.CouponBatchIssuePreviewDTO;
import com.lemnt.promotion.domain.coupon.gateway.CouponTemplateGateway;
import com.lemnt.promotion.domain.coupon.model.CouponBatchIssueRules;
import com.lemnt.promotion.domain.coupon.model.CouponRules;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class CouponBatchIssuePreviewQueryExe {
    private final CouponTemplateGateway templates;

    public CouponBatchIssuePreviewDTO execute(Long templateId) {
        CouponRules.id(templateId);
        var template = templates.template(templateId);
        if (!CouponBatchIssueRules.available(template, templates.now())) {
            throw new ServiceException("模板已停用、已过期或不支持后台发放", 400);
        }
        return new CouponBatchIssuePreviewDTO(
                CouponDTOConverter.template(template), CouponBatchIssueRules.fingerprint(template));
    }
}
