package com.lemnt.member.infrastructure.member.mapper;

import com.lemnt.member.infrastructure.member.dataobject.BenefitActionDO;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

/**
 * member_benefit_action 表数据访问接口。
 */
@Mapper
public interface BenefitActionMapper extends BaseMapper<BenefitActionDO> {}
