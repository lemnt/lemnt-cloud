package com.lemnt.promotion.infrastructure.promotion.mapper;

import org.apache.ibatis.annotations.*;

@Mapper
public interface SeckillQuotaMapper {
    @Select("SELECT COUNT(*) FROM promotion_seckill_quota_ready WHERE activity_id=#{activityId}")
    int ready(@Param("activityId") Long activityId);

    @Insert("INSERT INTO promotion_seckill_quota_ready(activity_id) VALUES(#{activityId})")
    int markReady(@Param("activityId") Long activityId);

    @Select("SELECT COALESCE(SUM(quantity),0) FROM promotion_seckill_quota WHERE activity_id=#{activityId} AND member_id=#{memberId} AND released=0")
    long used(@Param("activityId") Long activityId, @Param("memberId") Long memberId);

    @Insert("INSERT INTO promotion_seckill_quota(order_no,activity_id,member_id,quantity,released) VALUES(#{orderNo},#{activityId},#{memberId},#{quantity},0)")
    int reserve(@Param("orderNo") String orderNo, @Param("activityId") Long activityId,
            @Param("memberId") Long memberId, @Param("quantity") int quantity);

    @Update("UPDATE promotion_seckill_quota SET released=1 WHERE order_no=#{orderNo} AND activity_id=#{activityId} AND member_id=#{memberId} AND released=0")
    int release(@Param("orderNo") String orderNo, @Param("activityId") Long activityId,
            @Param("memberId") Long memberId);
}
