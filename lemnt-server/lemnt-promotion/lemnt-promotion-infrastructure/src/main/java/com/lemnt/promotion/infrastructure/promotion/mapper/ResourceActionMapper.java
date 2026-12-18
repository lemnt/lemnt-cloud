package com.lemnt.promotion.infrastructure.promotion.mapper;

import com.lemnt.promotion.infrastructure.promotion.dataobject.ResourceActionDO;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * promotion_resource_action 表数据访问接口。
 */
@Mapper
public interface ResourceActionMapper extends BaseMapper<ResourceActionDO> {
    /** 唯一键冲突时保留原指纹，并取得同一订单资源行的排他锁。 */
    void lockOrder(@Param("no") String no, @Param("hash") String hash);
}
