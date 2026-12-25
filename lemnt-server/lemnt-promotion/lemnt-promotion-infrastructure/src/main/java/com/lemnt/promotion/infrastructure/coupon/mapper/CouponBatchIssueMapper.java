package com.lemnt.promotion.infrastructure.coupon.mapper;

import com.lemnt.promotion.infrastructure.coupon.dataobject.CouponBatchIssueDO;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface CouponBatchIssueMapper extends BaseMapper<CouponBatchIssueDO> {
    void createIfAbsent(CouponBatchIssueDO record);

    CouponBatchIssueDO lock(
            @Param("operatorId") Long operatorId, @Param("requestNo") String requestNo);

    CouponBatchIssueDO find(
            @Param("operatorId") Long operatorId, @Param("requestNo") String requestNo);

    int saveOutcomes(CouponBatchIssueDO record);
}
