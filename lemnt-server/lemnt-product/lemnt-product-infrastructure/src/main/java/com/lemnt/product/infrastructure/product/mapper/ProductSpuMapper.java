package com.lemnt.product.infrastructure.product.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.lemnt.product.domain.product.model.ProductCatalogFilter;
import com.lemnt.product.domain.product.model.ProductSkuTotals;
import com.lemnt.product.domain.product.model.StoreFilter;
import com.lemnt.product.infrastructure.product.dataobject.ProductSpuDO;
import com.lemnt.product.infrastructure.product.dataobject.StoreProductDO;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

/**
 * Spu 表数据访问接口。
 */
@Mapper
public interface ProductSpuMapper extends BaseMapper<ProductSpuDO> {

    /**
     * 锁定商品SPU。
     */
    ProductSpuDO lockSpu(Long id);

    /**
     * 查询商品。
     */
    List<StoreProductDO> products(StoreFilter filter);

    /**
     * 数量。
     */
    long storeCatalogCount(StoreFilter filter);

    /** 当前页仅做一次 SKU 聚合，排除已删除的规格。 */
    List<ProductSkuTotals> skuTotals(@Param("spuIds") List<Long> spuIds);

    /**
     * 可见。
     */
    Long visible(Long id);

    boolean purchaseEnabled(Long id);

    List<StoreProductDO> publicPrices(@Param("ids") List<Long> ids);

    /**
     * 按SKU真实库存聚合进行库存分组分页，分页总数由MyBatis Plus计算。
     */
    Page<ProductSpuDO> selectStockPage(
            Page<ProductSpuDO> page,
            @Param("filter") ProductCatalogFilter filter,
            @Param("alertStock") int alertStock);

    /**
     * 复杂库存聚合计数；普通CRUD继续使用BaseMapper。
     */
    long countStockSpus(
            @Param("filter") ProductCatalogFilter filter, @Param("alertStock") int alertStock);
}
