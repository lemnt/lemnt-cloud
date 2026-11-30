package com.lemnt.promotion.infrastructure.promotion.mapper;

import com.lemnt.promotion.infrastructure.promotion.dataobject.ResourceActionDO;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

/**
 * promotion_resource_action 表数据访问接口。
 */
@Mapper
public interface ResourceActionMapper extends BaseMapper<ResourceActionDO> {
}
