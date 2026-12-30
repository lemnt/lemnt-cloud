package com.lemnt.product.infrastructure.product.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.lemnt.product.domain.product.model.ProductCommentCounts;
import com.lemnt.product.domain.product.model.ProductCommentFilter;
import com.lemnt.product.domain.product.model.ProductPublicCommentFilter;
import com.lemnt.product.infrastructure.product.dataobject.ProductCommentDO;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

/** 商品评价表访问接口。 */
@Mapper
public interface ProductCommentMapper extends BaseMapper<ProductCommentDO> {
    /** 序列化商家回复，重复回复保留原内容与时间。 */
    ProductCommentDO lock(Long id);

    Page<ProductCommentDO> visiblePage(
            Page<ProductCommentDO> page, @Param("f") ProductPublicCommentFilter f);

    Page<ProductCommentDO> adminPage(
            Page<ProductCommentDO> page, @Param("f") ProductCommentFilter f);

    ProductCommentCounts countVisible(@Param("spuId") Long spuId);

    /** 旧购买唯一事实检查包含逻辑删除行，防止重复投稿或猜测旧订单项。 */
    List<ProductCommentDO> legacyForLink(
            @Param("orderNo") String orderNo, @Param("skuId") Long skuId);
}
