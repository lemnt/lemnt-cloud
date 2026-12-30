package com.lemnt.promotion.application.promotion.service;

import com.lemnt.common.core.exception.ServiceException;

import java.util.List;
import java.util.Objects;

/** 在活动行锁内应用显式库存修改，纯配置修改不复写实时活动库存。 */
final class ActivityStockUpdate {
    private ActivityStockUpdate() {}

    static int resolve(Integer current, Integer requested, Integer expected) {
        if (requested == null || requested < 0) throw new ServiceException("库存不合法", 400);
        if (current == null) {
            if (expected != null) throw new ServiceException("活动SKU已变化，请刷新", 409);
            return requested;
        }
        if (expected == null || expected < 0)
            throw new ServiceException("缺少编辑时库存快照，请刷新后重试", 409);
        if (Objects.equals(expected, requested)) return current;
        if (!Objects.equals(expected, current))
            throw new ServiceException("可用库存已变化，请刷新后重新调整库存", 409);
        return requested;
    }

    static int sum(List<Integer> values) {
        long total = values.stream().mapToLong(Integer::longValue).sum();
        if (total < 0 || total > Integer.MAX_VALUE) throw new ServiceException("活动库存合计超限", 400);
        return (int) total;
    }

    static int total(int currentStock, int currentTotal, int nextStock) {
        long total = (long) currentTotal - currentStock + nextStock;
        if (total < nextStock || total > Integer.MAX_VALUE)
            throw new ServiceException("活动总库存不合法或已超限", 409);
        return (int) total;
    }
}
