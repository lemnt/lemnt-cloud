package com.lemnt.order.infrastructure.brokerage.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lemnt.order.infrastructure.brokerage.dataobject.OrderCommissionLineDO;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface OrderCommissionLineMapper extends BaseMapper<OrderCommissionLineDO> {}
