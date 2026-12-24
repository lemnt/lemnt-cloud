package com.lemnt.promotion.infrastructure.promotion.mapper;

import com.lemnt.promotion.infrastructure.promotion.dataobject.DiyReleaseDO;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface DiyReleaseMapper extends BaseMapper<DiyReleaseDO> {
    DiyReleaseDO selectActive();
}
