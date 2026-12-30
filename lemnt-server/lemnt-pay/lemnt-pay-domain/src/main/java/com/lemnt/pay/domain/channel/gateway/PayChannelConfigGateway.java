package com.lemnt.pay.domain.channel.gateway;

import com.lemnt.common.domain.model.PageResult;
import com.lemnt.pay.domain.channel.model.PayChannelConfig;
import com.lemnt.pay.domain.channel.model.PayChannelFilter;

import java.util.List;

/**
 * 支付渠道配置表存储契约。
 */
public interface PayChannelConfigGateway {
    /**
     * 分页查询渠道配置。
     */
    PageResult<PayChannelConfig> page(PayChannelFilter filter);

    /**
     * 按主键查询。
     */
    PayChannelConfig find(Long id);

    /** 锁定未删除的渠道记录，串行化新支付尝试与配置修改。 */
    PayChannelConfig lock(Long id);

    /** 判断是否有历史交易引用该编码（含关闭单）。 */
    boolean referenced(String code);

    /**
     * 查询全部渠道，供选择使用。
     */
    List<PayChannelConfig> listAll();

    /**
     * 渠道编码是否已被其他配置占用。
     */
    boolean exists(String code, Long excludeId);

    /**
     * 新增渠道配置，由数据库分配主键。
     */
    PayChannelConfig insert(PayChannelConfig value);

    /**
     * 全量更新允许修改的字段。
     */
    boolean update(PayChannelConfig value);

    /**
     * 逻辑删除。
     */
    boolean delete(Long id);
}
