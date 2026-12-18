package com.lemnt.system.infrastructure.auth.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lemnt.system.infrastructure.auth.dataobject.UserRoleDO;
import org.apache.ibatis.annotations.Mapper;

/**
 * UserRelation 数据层
 *
 * @author wangxx
 */
@Mapper
public interface UserRoleMapper extends BaseMapper<UserRoleDO> {}
