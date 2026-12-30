package com.lemnt.member.infrastructure.growth.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lemnt.member.infrastructure.growth.dataobject.LevelAssignReceiptDO;
import org.apache.ibatis.annotations.Mapper;

/** 等级分配回执表。 */
@Mapper
public interface MemberLevelAssignReceiptMapper extends BaseMapper<LevelAssignReceiptDO> {}
