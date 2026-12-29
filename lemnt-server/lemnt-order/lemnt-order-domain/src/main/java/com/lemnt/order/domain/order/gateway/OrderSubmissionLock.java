package com.lemnt.order.domain.order.gateway;

import java.util.function.Supplier;

/** 同一订单从建单到库存扣减只允许一个提交过程。 */
public interface OrderSubmissionLock {
    <T> T execute(String orderNo, Supplier<T> action);
}
