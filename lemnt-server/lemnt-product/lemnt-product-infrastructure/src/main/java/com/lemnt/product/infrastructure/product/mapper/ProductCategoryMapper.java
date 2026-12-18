package com.lemnt.product.infrastructure.product.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lemnt.product.infrastructure.product.dataobject.ProductCategoryDO;
import org.apache.ibatis.annotations.Mapper;

/**
 * ProductCategory 表数据访问接口。
 */
@Mapper
public interface ProductCategoryMapper extends BaseMapper<ProductCategoryDO> {}
