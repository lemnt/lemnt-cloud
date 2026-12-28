package com.lemnt.order.infrastructure.brokerage.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lemnt.order.infrastructure.brokerage.dataobject.BrokerageRecordDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * BrokerageRecord 表 CRUD。
 */
@Mapper
public interface BrokerageRecordMapper extends BaseMapper<BrokerageRecordDO> {
    /** 仅延后仍待结算且已到重试时间的记录。 */
    int deferSettlement(@Param("id") Long id);

    /** 锁定记录，避免同时解冻和按旧状态扣回。 */
    BrokerageRecordDO lock(@Param("id") Long id);
}
