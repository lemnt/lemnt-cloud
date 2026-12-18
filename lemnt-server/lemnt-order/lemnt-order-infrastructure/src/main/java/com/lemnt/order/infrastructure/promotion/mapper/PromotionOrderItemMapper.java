package com.lemnt.order.infrastructure.promotion.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lemnt.order.infrastructure.promotion.dataobject.PromotionOrderItemDO;
import org.apache.ibatis.annotations.Mapper;

/**
 * 活动订单商品行表 CRUD。
 */
@Mapper
public interface PromotionOrderItemMapper extends BaseMapper<PromotionOrderItemDO> {}
