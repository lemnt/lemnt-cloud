package com.lemnt.product.infrastructure.product.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lemnt.product.infrastructure.product.dataobject.ProductCategoryDO;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * ProductCategory 表数据访问接口。
 */
@Mapper
public interface ProductCategoryMapper extends BaseMapper<ProductCategoryDO> {
    ProductCategoryDO lockCategory(@Param("id") Long id);
}
