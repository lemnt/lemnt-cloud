package com.lemnt.promotion.application.coupon.executor;

import com.lemnt.promotion.application.coupon.converter.CouponDTOConverter;
import com.lemnt.promotion.application.coupon.dto.CouponTemplateDTO;
import com.lemnt.promotion.domain.coupon.gateway.CouponTemplateGateway;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import com.lemnt.common.domain.model.PageResult;
import com.lemnt.promotion.application.coupon.qry.CouponTemplatePageQry;
import com.lemnt.promotion.domain.coupon.model.CouponTemplateFilter;

/**
 * 优惠券模板列表查询执行器。
 */
@Component
@RequiredArgsConstructor
public class CouponTemplateListQueryExe {
    private final CouponTemplateGateway couponTemplateGateway;

    /**
     * 执行优惠券模板列表查询。
     */
    public PageResult<CouponTemplateDTO> page(CouponTemplatePageQry q) {
        String keyword = q.keyword() == null ? null : q.keyword().strip();
        var page = couponTemplateGateway.page(new CouponTemplateFilter(q.templateId(),
                keyword == null || keyword.isEmpty() ? null : keyword, q.kind(), q.takeType(),
                q.enabled(), q.giftEligible(), q.pageNum(), q.pageSize()));
        return PageResult.of(page.getRecords().stream().map(CouponDTOConverter::template).toList(), page.getTotal());
    }

    /** 兼容旧调用，不静默截断。 */
    public List<CouponTemplateDTO> execute() {
        return couponTemplateGateway.templates().stream()
                .map(CouponDTOConverter::template)
                .toList();
    }
}
