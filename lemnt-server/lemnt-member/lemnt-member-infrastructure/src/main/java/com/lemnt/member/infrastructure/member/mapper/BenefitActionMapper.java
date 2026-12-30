package com.lemnt.member.infrastructure.member.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lemnt.member.infrastructure.member.dataobject.BenefitActionDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * member_benefit_action 表数据访问接口。
 */
@Mapper
public interface BenefitActionMapper extends BaseMapper<BenefitActionDO> {

    /** 唯一键并发冲突时重新读取已提交记录，校验摘要。 */
    BenefitActionDO lockReceipt(
            @Param("orderNo") String orderNo,
            @Param("bizKey") String bizKey,
            @Param("action") String action);
}
