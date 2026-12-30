package com.lemnt.promotion.application.coupon.executor;

import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.promotion.application.coupon.converter.CouponDTOConverter;
import com.lemnt.promotion.application.coupon.dto.CouponManagementPageDTO;
import com.lemnt.promotion.application.coupon.qry.CouponManagementPageQry;
import com.lemnt.promotion.domain.coupon.gateway.CouponGateway;
import com.lemnt.promotion.domain.coupon.model.CouponFilter;
import com.lemnt.promotion.domain.coupon.model.CouponRules;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Set;

/**
 * 后台会员持券分页查询。
 */
@Component
@RequiredArgsConstructor
public class CouponManagementPageQueryExe {
    private final CouponGateway coupons;

    /**
     * 限定查询范围和分页大小，返回实际持券快照。
     */
    public CouponManagementPageDTO execute(CouponManagementPageQry query) {
        if (query.pageNum() < 1
                || query.pageSize() < 1
                || query.pageSize() > 100
                || (query.status() != null
                        && !Set.of("AVAILABLE", "LOCKED", "USED", "EXPIRED")
                                .contains(query.status()))) {
            throw new ServiceException("持券查询参数不合法", 400);
        }
        if (query.memberId() != null) {
            CouponRules.id(query.memberId());
        }
        if (query.templateId() != null) {
            CouponRules.id(query.templateId());
        }
        String name = query.couponName() == null ? null : query.couponName().strip();
        if ((name != null && name.length() > 100)
                || (query.issuedFrom() != null && (query.issuedFrom().getYear() < 1000 || query.issuedFrom().getYear() > 9998))
                || (query.issuedThrough() != null && (query.issuedThrough().getYear() < 1000 || query.issuedThrough().getYear() > 9998))
                || (query.issuedFrom() != null && query.issuedThrough() != null
                        && query.issuedFrom().isAfter(query.issuedThrough()))) {
            throw new ServiceException("券名或领取日期范围不合法", 400);
        }
        var page =
                coupons.page(
                        new CouponFilter(
                                query.memberId(),
                                query.templateId(),
                                query.status(),
                                name == null || name.isEmpty() ? null : name,
                                query.issuedFrom() == null ? null : query.issuedFrom().atStartOfDay(),
                                query.issuedThrough() == null ? null : query.issuedThrough().plusDays(1).atStartOfDay(),
                                query.pageNum(),
                                query.pageSize()));
        return new CouponManagementPageDTO(
                page.getRecords().stream().map(CouponDTOConverter::coupon).toList(),
                page.getTotal());
    }
}
