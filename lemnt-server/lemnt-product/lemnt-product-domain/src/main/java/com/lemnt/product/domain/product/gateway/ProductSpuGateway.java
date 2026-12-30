package com.lemnt.product.domain.product.gateway;

import com.lemnt.product.domain.product.model.ProductCatalogFilter;
import com.lemnt.product.domain.product.model.ProductCatalogPage;
import com.lemnt.product.domain.product.model.ProductRelationSpu;
import com.lemnt.product.domain.product.model.ProductSpu;
import com.lemnt.product.domain.product.model.ProductSpuStatusCount;
import com.lemnt.product.domain.product.model.StoreFilter;
import com.lemnt.product.domain.product.model.StoreProduct;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/** Spu 表领域存储接口。 */
public interface ProductSpuGateway {
    /** 批量查询未删除的SPU主体。 */
    List<ProductSpu> findSpus(List<Long> ids);

    /** 锁定SPU，串行管理状态与SKU维护。 */
    ProductSpu lockSpu(Long id);

    /** 条件切换状态，删除使用终态保留历史ID。 */
    boolean transition(Long id, String expected, String target);

    /** 按筛选条件统计非删除商品状态。 */
    ProductSpuStatusCount counts(String name, Long categoryId, Long brandId, String keyword);

    /** 查询有限条在售商品供选择。 */
    List<ProductSpu> simpleList(String name, int limit);

    /** 转换分页查询或分页响应。 */
    ProductCatalogPage page(ProductCatalogFilter filter);

    /** 更新商品SPU。 */
    boolean updateSpu(ProductSpu value, Long expectedVersion);

    /** 仅更新商品分类，避免覆盖整个 SPU 或 SKU。 */
    boolean moveCategory(Long id, Long expectedCategoryId, Long targetCategoryId);

    /** 上架状态。 */
    boolean shelf(Long id, boolean onShelf);

    /** 查询商品。 */
    List<StoreProduct> products(StoreFilter filter);

    /** 按件数调整SPU净销量，支付为正、售后为负，冲减后不得为负数。 */
    void adjustSales(Long spuId, int delta);

    /** 读取当前销量，无行或空值按0。 */
    int salesCount(Long spuId);

    /** 以数据库原子增量记录一次有效详情浏览。下架竞争导致无记录时返回false。 */
    boolean recordBrowse(Long spuId);

    /** 数量。 */
    long storeCount(StoreFilter filter);

    /** 已有商品SPU编号集合。 */
    List<Long> existingSpuIds(List<Long> ids);

    /** 保存商品主体，不写入 SKU 或属性。 */
    ProductSpu insertSpu(ProductSpu value);

    /** 读取商品主体。 */
    ProductSpu findSpu(Long id);

    /** 检查商品在小程序是否可见。 */
    boolean visible(Long id);

    boolean purchaseEnabled(Long id);

    Map<Long, ProductRelationSpu> publicRelations(List<Long> ids);

    Map<Long, BigDecimal> publicPrices(List<Long> ids);
}
