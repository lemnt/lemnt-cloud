package com.lemnt.order.domain.brokerage.gateway;

import com.lemnt.common.domain.model.PageResult;
import com.lemnt.order.domain.brokerage.model.BrokerageRecord;
import com.lemnt.order.domain.brokerage.model.BrokerageRecordFilter;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 佣金记录存储契约。
 */
public interface BrokerageRecordGateway {
    BrokerageRecord find(Long id);

    /** 退款、解冻以同一记录为序，读取锁定后的当前状态。 */
    BrokerageRecord lock(Long id);

    BrokerageRecord findByBiz(Long userId, Integer bizType, String bizId);

    BrokerageRecord save(BrokerageRecord value);

    PageResult<BrokerageRecord> page(BrokerageRecordFilter filter);

    List<BrokerageRecord> byBiz(Integer bizType, String bizId);

    /** 独立保存失败次数及下次重试时间。 */
    void deferSettlement(Long id);

    List<BrokerageRecord> due(Integer status, LocalDateTime now, int limit);

    boolean updateStatus(Long id, Integer expected, Integer next);

    /**
     * 按原金额 CAS 更新退款扣回累计金额，避免并发重复扣回。
     */
    boolean updatePrice(Long id, BigDecimal expected, BigDecimal next, BigDecimal totalPrice);
}
