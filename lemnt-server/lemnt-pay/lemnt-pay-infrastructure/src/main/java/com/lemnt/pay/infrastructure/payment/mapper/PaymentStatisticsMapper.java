package com.lemnt.pay.infrastructure.payment.mapper;

import com.lemnt.pay.domain.payment.model.PaymentStatistics;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;

/**
 * 支付统计实时聚合查询。
 */
@Mapper
public interface PaymentStatisticsMapper {

    /** 区间支付与退款成功合计，附钱包全量快照。 */
    PaymentStatistics.Summary summary(
            @Param("from") LocalDateTime from, @Param("until") LocalDateTime until);
}
