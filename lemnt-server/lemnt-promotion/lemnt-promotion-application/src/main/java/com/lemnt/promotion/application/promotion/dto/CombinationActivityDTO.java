package com.lemnt.promotion.application.promotion.dto;

import com.lemnt.promotion.domain.promotion.model.ActivityLifecycle;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 拼团活动查询结果。
 */
public record CombinationActivityDTO(
        Long id,
        String name,
        Long spuId,
        String spuName,
        String picUrl,
        BigDecimal combinationPrice,
        Integer totalLimitCount,
        Integer singleLimitCount,
        LocalDateTime startTime,
        LocalDateTime endTime,
        Integer userSize,
        Boolean virtualGroup,
        Integer status,
        ActivityLifecycle lifecycle,
        Integer limitDuration,
        List<CombinationProductDTO> products) {}
