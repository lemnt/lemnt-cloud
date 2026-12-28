package com.lemnt.order.application.aftersale.executor;

import com.lemnt.common.domain.model.PageResult;
import com.lemnt.order.application.aftersale.converter.AfterSaleDTOConverter;
import com.lemnt.order.application.aftersale.dto.AfterSaleDTO;
import com.lemnt.order.application.aftersale.dto.AfterSaleStatusCountsDTO;
import com.lemnt.order.application.aftersale.qry.AfterSalePageQry;
import com.lemnt.order.domain.aftersale.gateway.AfterSaleGateway;
import com.lemnt.order.domain.aftersale.model.AfterSaleFilter;
import com.lemnt.order.domain.aftersale.model.AfterSaleSummary;
import com.lemnt.order.domain.order.model.OrderRules;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Set;

/**
 * 售后分页查询。
 */
@Component
@RequiredArgsConstructor
public class AfterSalePageQueryExe {
    private final AfterSaleGateway afterSales;

    /**
     * 按精确条件查询售后，不混用支付退款交易状态。
     */
    public PageResult<AfterSaleDTO> execute(AfterSalePageQry qry) {
        var page = afterSales.afterSalePage(filter(qry));
        return PageResult.of(
                page.getRecords().stream().map(AfterSaleDTOConverter::toDTO).toList(),
                page.getTotal());
    }

    /** 按当前筛选统计全部售后申请和已退款售后单。 */
    public AfterSaleSummary summary(AfterSalePageQry qry) {
        return afterSales.summary(filter(qry));
    }

    /** 全部与各状态数量来自同一次分组查询，避免并发更新导致总数不一致。 */
    public AfterSaleStatusCountsDTO statusCounts(AfterSalePageQry qry) {
        var counts = new LinkedHashMap<String, Long>();
        long total = 0L;
        for (var row : afterSales.statusCounts(filter(qry))) {
            total = Math.addExact(total, row.count());
            counts.put(row.status(), row.count());
        }
        return new AfterSaleStatusCountsDTO(total, counts);
    }

    private AfterSaleFilter filter(AfterSalePageQry qry) {
        if (qry == null
                || qry.pageNum() < 1
                || qry.pageNum() > 1000000
                || qry.pageSize() < 1
                || qry.pageSize() > 100) {
            throw new IllegalArgumentException("分页参数不合法");
        }
        String no =
                qry.orderNo() == null || qry.orderNo().isBlank()
                        ? null
                        : OrderRules.text(qry.orderNo(), 40);
        String refundNo =
                qry.refundNo() == null || qry.refundNo().isBlank()
                        ? null
                        : OrderRules.text(qry.refundNo(), 40);
        if (qry.memberId() != null && qry.memberId() <= 0) {
            throw new IllegalArgumentException("会员编号不合法");
        }
        var from = qry.from();
        var to = qry.to();
        if ((from == null) != (to == null)
                || (from != null
                        && (from.isAfter(to)
                                || from.isBefore(LocalDate.of(1970, 1, 1))
                                || to.isAfter(LocalDate.of(9998, 12, 31))))) {
            throw new IllegalArgumentException("申请日期区间不合法");
        }
        String status = qry.status() == null || qry.status().isBlank() ? null : qry.status();
        if (status != null
                && !Set.of(
                                "REQUESTED",
                                "REJECTED",
                                "AWAITING_RETURN",
                                "RETURNED",
                                "WAIT_REFUND",
                                "RETURN_REJECTED",
                                "REFUNDING",
                                "REFUNDED",
                                "CANCELLED")
                        .contains(status)) {
            throw new IllegalArgumentException("售后状态不合法");
        }
        return new AfterSaleFilter(
                no,
                status,
                qry.memberId(),
                refundNo,
                from == null ? null : from.atStartOfDay(),
                to == null ? null : to.plusDays(1).atStartOfDay(),
                (qry.pageNum() - 1) * qry.pageSize(),
                qry.pageSize());
    }
}
