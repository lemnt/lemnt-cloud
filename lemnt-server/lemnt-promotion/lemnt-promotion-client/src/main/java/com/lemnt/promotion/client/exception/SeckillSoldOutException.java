package com.lemnt.promotion.client.exception;

import java.io.Serial;

/** 仅表示秒杀冻结因库存不足被拒绝，调用方不能把通信异常视为售罄。 */
public final class SeckillSoldOutException extends RuntimeException {
    @Serial private static final long serialVersionUID = 1L;

    public SeckillSoldOutException() {
        super("秒杀库存不足");
    }
}
