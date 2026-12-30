package com.lemnt.promotion.infrastructure.promotion.mapper;

import com.lemnt.promotion.infrastructure.promotion.dataobject.CombinationRecordDO;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

/**
 * 拼团记录表 CRUD 及成团人数串行更新行锁。
 */
@Mapper
public interface CombinationRecordMapper extends BaseMapper<CombinationRecordDO> {

    /**
     * 锁定拼团记录。
     */
    CombinationRecordDO lockById(Long id);

    /** 真实参团人数按会员去重，不包含待付、退团及历史虚拟席位。 */
    long distinctParticipantCount();
}
