package com.lemnt.product.infrastructure.product.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lemnt.product.infrastructure.product.dataobject.ProductSpecValueDO;
import org.apache.ibatis.annotations.Mapper;

/**
 * mall_product_spec_value表访问接口。
 */
@Mapper
public interface ProductSpecValueMapper extends BaseMapper<ProductSpecValueDO> {
    /**
     * 锁定字典记录。
     */
    ProductSpecValueDO lock(Long id);
}
