package com.lemnt.order.infrastructure.order.gateway;

import com.baomidou.lock.LockTemplate;
import com.baomidou.lock.executor.RedissonLockExecutor;
import com.lemnt.common.core.exception.ServiceException;
import com.lemnt.order.domain.order.gateway.OrderSubmissionLock;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.function.Supplier;

/** 跨实例串行化相同订单的提交，远程调用期间不持有数据库行锁。 */
@Component
@RequiredArgsConstructor
public class OrderSubmissionLockImpl implements OrderSubmissionLock {
    private final LockTemplate locks;

    @Override
    public <T> T execute(String orderNo, Supplier<T> action) {
        var lock = locks.lock("lemnt:order:submit:" + orderNo, -1, 3000, RedissonLockExecutor.class);
        if (lock == null) {
            throw new ServiceException("订单提交中，请使用原请求重试", 409);
        }
        try {
            return action.get();
        } finally {
            locks.releaseLock(lock);
        }
    }
}
