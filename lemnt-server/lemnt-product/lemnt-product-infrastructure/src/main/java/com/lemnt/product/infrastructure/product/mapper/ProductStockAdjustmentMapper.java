package com.lemnt.product.infrastructure.product.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lemnt.product.infrastructure.product.dataobject.ProductStockAdjustmentDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface ProductStockAdjustmentMapper extends BaseMapper<ProductStockAdjustmentDO> {
    ProductStockAdjustmentDO lock(@Param("requestNo") String requestNo, @Param("skuId") Long skuId);
}
