package com.lemnt.promotion.infrastructure.promotion.mapper;

import com.lemnt.promotion.infrastructure.promotion.dataobject.DiyStateDO;
import com.lemnt.promotion.infrastructure.promotion.dataobject.DiyPublicationStateDO;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface DiyStateMapper extends BaseMapper<DiyStateDO> {
    DiyStateDO lockPublication();

    DiyPublicationStateDO publicationState();
}
