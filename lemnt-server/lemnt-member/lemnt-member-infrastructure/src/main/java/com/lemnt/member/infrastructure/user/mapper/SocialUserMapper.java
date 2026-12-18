package com.lemnt.member.infrastructure.user.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lemnt.member.infrastructure.user.dataobject.SocialUserDO;
import org.apache.ibatis.annotations.Mapper;

/**
 * member_social_user 表数据访问接口。
 */
@Mapper
public interface SocialUserMapper extends BaseMapper<SocialUserDO> {}
