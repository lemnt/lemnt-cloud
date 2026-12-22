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
    /** 按完整唯一键锁定订单的 FENCE 行，返回空表示尚未创建。 */
    Long lockFence(@Param("no") String no);
}
