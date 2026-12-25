package com.lemnt.promotion.application.promotion.dto;

import com.lemnt.promotion.domain.promotion.model.ActivityLifecycle;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 后台秒杀活动查询结果，含商品简称与活动商品。
 */
public record SeckillActivityDTO(
        Long id,
        Long spuId,
        String spuName,
        String picUrl,
        BigDecimal seckillPrice,
        String name,
        Integer status,
        ActivityLifecycle lifecycle,
        String remark,
        LocalDateTime startTime,
        LocalDateTime endTime,
        Integer sort,
        List<Long> configIds,
        Integer totalLimitCount,
        Integer singleLimitCount,
        Integer stock,
        Integer totalStock,
        List<SeckillProductDTO> products) {}
