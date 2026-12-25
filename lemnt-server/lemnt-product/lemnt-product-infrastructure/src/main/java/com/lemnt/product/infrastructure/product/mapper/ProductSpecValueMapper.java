package com.lemnt.product.infrastructure.product.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lemnt.product.infrastructure.product.dataobject.ProductSpecValueDO;
import com.lemnt.product.infrastructure.product.dataobject.ProductSpecValuePreviewDO;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

/** mall_product_spec_value表访问接口。 */
@Mapper
public interface ProductSpecValueMapper extends BaseMapper<ProductSpecValueDO> {
    List<ProductSpecValuePreviewDO> previews(@Param("specIds") List<Long> specIds);

    /** 锁定字典记录。 */
    ProductSpecValueDO lock(Long id);
}
