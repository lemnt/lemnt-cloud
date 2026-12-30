package com.lemnt.product.infrastructure.product.gateway;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.lemnt.product.domain.product.gateway.ProductSpuGateway;
import com.lemnt.product.domain.product.model.*;
import com.lemnt.product.domain.product.model.ProductRelationSpu;
import com.lemnt.product.infrastructure.product.converter.ProductCatalogConverter;
import com.lemnt.product.infrastructure.product.dataobject.ProductSpuDO;
import com.lemnt.product.infrastructure.product.mapper.ProductSpuMapper;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Spu 表持久化实现。 */
@Component
@RequiredArgsConstructor
public class ProductSpuGatewayImpl implements ProductSpuGateway {
    private final ProductSpuMapper productSpuMapper;

    @Override
    public List<ProductSpu> findSpus(List<Long> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        return productSpuMapper
                .selectList(
                        Wrappers.lambdaQuery(ProductSpuDO.class)
                                .in(ProductSpuDO::getId, ids)
                                .ne(ProductSpuDO::getStatus, "DELETED"))
                .stream()
                .map(row -> ProductCatalogConverter.spu(row, List.of()))
                .toList();
    }

    @Override
    public ProductSpu lockSpu(Long id) {
        return ProductCatalogConverter.spu(productSpuMapper.lockSpu(id), List.of());
    }

    @Override
    public boolean transition(Long id, String expected, String target) {
        return productSpuMapper.update(
                        null,
                        Wrappers.lambdaUpdate(ProductSpuDO.class)
                                .eq(ProductSpuDO::getId, id)
                                .eq(ProductSpuDO::getStatus, expected)
                                .setIncrBy(ProductSpuDO::getEditVersion, 1)
                                .set(ProductSpuDO::getStatus, target))
                == 1;
    }

    @Override
    public ProductSpuStatusCount counts(
            String name, Long categoryId, Long brandId, String keyword) {
        var onShelf =
                new ProductCatalogFilter(
                        name, "ON_SHELF", 0, 1, categoryId, brandId, null, keyword);
        var offShelf =
                new ProductCatalogFilter(
                        name, "OFF_SHELF", 0, 1, categoryId, brandId, null, keyword);
        var recycled =
                new ProductCatalogFilter(
                        name, "RECYCLED", 0, 1, categoryId, brandId, null, keyword);
        return new ProductSpuStatusCount(
                productSpuMapper.selectCount(query(onShelf)),
                productSpuMapper.selectCount(query(offShelf)),
                productSpuMapper.selectCount(query(recycled)),
                productSpuMapper.countStockSpus(
                        new ProductCatalogFilter(
                                name,
                                null,
                                0,
                                1,
                                categoryId,
                                brandId,
                                ProductStockStatus.SOLD_OUT,
                                keyword),
                        ProductStockStatus.ALERT_STOCK),
                productSpuMapper.countStockSpus(
                        new ProductCatalogFilter(
                                name,
                                null,
                                0,
                                1,
                                categoryId,
                                brandId,
                                ProductStockStatus.LOW_STOCK,
                                keyword),
                        ProductStockStatus.ALERT_STOCK));
    }

    @Override
    public List<ProductSpu> simpleList(String name, int limit) {
        var filter = new ProductCatalogFilter(name, "ON_SHELF", 0, limit, null, null, null);
        return productSpuMapper
                .selectPage(
                        new Page<>(1, limit, false),
                        query(filter)
                                .select(
                                        ProductSpuDO.class,
                                        field -> !"parameters".equals(field.getProperty()))
                                .orderByDesc(ProductSpuDO::getSort)
                                .orderByDesc(ProductSpuDO::getId))
                .getRecords()
                .stream()
                .map(row -> ProductCatalogConverter.spu(row, List.of()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public ProductCatalogPage page(ProductCatalogFilter filter) {
        var pagination =
                new Page<ProductSpuDO>((long) filter.offset() / filter.limit() + 1, filter.limit());
        var page =
                filter.stockStatus() == null
                        ? productSpuMapper.selectPage(
                                pagination,
                                query(filter)
                                        .select(
                                                ProductSpuDO.class,
                                                field -> !"parameters".equals(field.getProperty()))
                                        .orderByDesc(ProductSpuDO::getSort)
                                        .orderByDesc(ProductSpuDO::getId))
                        : productSpuMapper.selectStockPage(
                                pagination, filter, ProductStockStatus.ALERT_STOCK);
        return new ProductCatalogPage(
                page.getRecords().stream()
                        .map(row -> ProductCatalogConverter.spu(row, List.of()))
                        .toList(),
                page.getTotal(),
                page.getRecords().isEmpty()
                        ? Map.of()
                        : productSpuMapper
                                .skuTotals(
                                        page.getRecords().stream()
                                                .map(ProductSpuDO::getId)
                                                .toList())
                                .stream()
                                .collect(
                                        Collectors.toMap(
                                                ProductSkuTotals::spuId, Function.identity())));
    }

    @Override
    public boolean updateSpu(ProductSpu value, Long expectedVersion) {
        var row = ProductCatalogConverter.spu(value);
        return productSpuMapper.update(
                        null,
                        Wrappers.<ProductSpuDO>lambdaUpdate()
                                .eq(ProductSpuDO::getEditVersion, expectedVersion)
                                .setIncrBy(ProductSpuDO::getEditVersion, 1)
                                .set(ProductSpuDO::getName, row.getName())
                                .set(
                                        row.getKeyword() != null,
                                        ProductSpuDO::getKeyword,
                                        row.getKeyword())
                                .set(
                                        row.getIntroduction() != null,
                                        ProductSpuDO::getIntroduction,
                                        row.getIntroduction())
                                .set(
                                        row.getSliderPicUrls() != null,
                                        ProductSpuDO::getSliderPicUrls,
                                        row.getSliderPicUrls())
                                .set(
                                        row.getParameters() != null,
                                        ProductSpuDO::getParameters,
                                        row.getParameters())
                                .set(row.getSort() != null, ProductSpuDO::getSort, row.getSort())
                                .set(
                                        row.getVirtualSalesCount() != null,
                                        ProductSpuDO::getVirtualSalesCount,
                                        row.getVirtualSalesCount())
                                .set(
                                        row.getSpecType() != null,
                                        ProductSpuDO::getSpecType,
                                        row.getSpecType())
                                .set(
                                        row.getGiveIntegral() != null,
                                        ProductSpuDO::getGiveIntegral,
                                        row.getGiveIntegral())
                                .set(
                                        row.getSubCommissionType() != null,
                                        ProductSpuDO::getSubCommissionType,
                                        row.getSubCommissionType())
                                .set(ProductSpuDO::getCategoryId, row.getCategoryId())
                                .set(ProductSpuDO::getBrandId, row.getBrandId())
                                .set(ProductSpuDO::getDescription, row.getDescription())
                                .set(ProductSpuDO::getImage, row.getImage())
                                .set(ProductSpuDO::getDeliveryTypes, row.getDeliveryTypes())
                                .set(
                                        ProductSpuDO::getDeliveryTemplateId,
                                        row.getDeliveryTemplateId())
                                .eq(ProductSpuDO::getId, row.getId())
                                .in(ProductSpuDO::getStatus, "ON_SHELF", "OFF_SHELF"))
                == 1;
    }

    @Override
    public boolean moveCategory(Long id, Long expectedCategoryId, Long targetCategoryId) {
        return productSpuMapper.update(
                        null,
                        Wrappers.<ProductSpuDO>lambdaUpdate()
                                .eq(ProductSpuDO::getId, id)
                                .eq(ProductSpuDO::getCategoryId, expectedCategoryId)
                                .in(ProductSpuDO::getStatus, "ON_SHELF", "OFF_SHELF")
                                .setIncrBy(ProductSpuDO::getEditVersion, 1)
                                .set(ProductSpuDO::getCategoryId, targetCategoryId))
                == 1;
    }

    @Override
    public boolean shelf(Long id, boolean onShelf) {
        return productSpuMapper.update(
                        null,
                        Wrappers.<ProductSpuDO>lambdaUpdate()
                                .setIncrBy(ProductSpuDO::getEditVersion, 1)
                                .set(ProductSpuDO::getStatus, (onShelf ? "ON_SHELF" : "OFF_SHELF"))
                                .eq(ProductSpuDO::getId, id)
                                .in(ProductSpuDO::getStatus, "ON_SHELF", "OFF_SHELF"))
                == 1;
    }

    /** 按件数调整SPU净销量，支付为正、售后为负，冲减后不得为负数。 */
    @Override
    public void adjustSales(Long spuId, int delta) {
        ProductCatalogValidation.id(spuId);
        if (delta == 0) {
            return;
        }
        int updated =
                productSpuMapper.update(
                        null,
                        Wrappers.<ProductSpuDO>lambdaUpdate()
                                .eq(ProductSpuDO::getId, spuId)
                                .ge(delta < 0, ProductSpuDO::getSalesCount, -(long) delta)
                                .setIncrBy(delta > 0, ProductSpuDO::getSalesCount, delta)
                                .setDecrBy(delta < 0, ProductSpuDO::getSalesCount, -(long) delta));
        if (updated != 1) {
            throw new IllegalStateException("SPU净销量调整失败");
        }
    }

    @Override
    public boolean recordBrowse(Long spuId) {
        return productSpuMapper.update(
                        null,
                        Wrappers.<ProductSpuDO>lambdaUpdate()
                                .eq(ProductSpuDO::getId, spuId)
                                .eq(ProductSpuDO::getStatus, "ON_SHELF")
                                .setIncrBy(ProductSpuDO::getBrowseCount, 1))
                == 1;
    }

    @Override
    public int salesCount(Long spuId) {
        var row =
                productSpuMapper.selectOne(
                        Wrappers.<ProductSpuDO>lambdaQuery()
                                .select(ProductSpuDO::getSalesCount)
                                .eq(ProductSpuDO::getId, spuId));
        return row == null || row.getSalesCount() == null ? 0 : row.getSalesCount();
    }

    @Override
    public List<StoreProduct> products(StoreFilter f) {
        return productSpuMapper.products(f).stream()
                .map(
                        v ->
                                new StoreProduct(
                                        v.getId(),
                                        v.getName(),
                                        v.getCategoryId(),
                                        v.getBrandId(),
                                        v.getImage(),
                                        v.getMinPrice(),
                                        v.getMaxPrice(),
                                        v.isAvailable(),
                                        v.getSalesCount(),
                                        v.getDisplaySalesCount()))
                .toList();
    }

    @Override
    /** 数量。 */
    public long storeCount(StoreFilter f) {
        return productSpuMapper.storeCatalogCount(f);
    }

    @Override
    /** 已有商品SPU编号集合。 */
    public List<Long> existingSpuIds(List<Long> ids) {
        return productSpuMapper
                .selectList(
                        Wrappers.<ProductSpuDO>lambdaQuery()
                                .select(ProductSpuDO::getId)
                                .in(ProductSpuDO::getId, ProductCatalogValidation.ids(ids, 1000))
                                .ne(ProductSpuDO::getStatus, "DELETED")
                                .orderByAsc(ProductSpuDO::getId))
                .stream()
                .map(ProductSpuDO::getId)
                .toList();
    }

    /** 保存商品主体，不写入 SKU 或属性。 */
    @Override
    public ProductSpu insertSpu(ProductSpu value) {
        var row = ProductCatalogConverter.spu(value);
        productSpuMapper.insert(row);
        return ProductCatalogConverter.spu(row, List.of());
    }

    /** 读取商品主体。 */
    @Override
    public ProductSpu findSpu(Long id) {
        return ProductCatalogConverter.spu(productSpuMapper.selectById(id), List.of());
    }

    /** 检查商品在小程序是否可见。 */
    @Override
    public boolean visible(Long id) {
        return productSpuMapper.visible(id) != null;
    }

    @Override
    public boolean purchaseEnabled(Long id) {
        return productSpuMapper.purchaseEnabled(id);
    }

    @Override
    public Map<Long, ProductRelationSpu> publicRelations(List<Long> ids) {
        if (ids.isEmpty()) return Map.of();
        return productSpuMapper.publicPrices(ids).stream()
                .collect(
                        Collectors.toMap(
                                row -> row.getId(),
                                row ->
                                        new ProductRelationSpu(
                                                row.getId(),
                                                row.getName(),
                                                row.getImage(),
                                                row.getMinPrice())));
    }

    @Override
    public Map<Long, BigDecimal> publicPrices(List<Long> ids) {
        if (ids.isEmpty()) return Map.of();
        return productSpuMapper.publicPrices(ids).stream()
                .collect(Collectors.toMap(row -> row.getId(), row -> row.getMinPrice()));
    }

    /** 统一商品列表、状态统计和选择查询的过滤条件。 */
    private LambdaQueryWrapper<ProductSpuDO> query(ProductCatalogFilter filter) {
        return Wrappers.<ProductSpuDO>lambdaQuery()
                .like(filter.name() != null, ProductSpuDO::getName, filter.name())
                .and(
                        filter.keyword() != null,
                        wrapper -> {
                            wrapper.apply(
                                    "(LOCATE({0},name)>0 OR LOCATE({0},keyword)>0 OR"
                                        + " LOCATE({0},code)>0)",
                                    filter.keyword());
                            if (filter.keywordId() != null) {
                                wrapper.or().eq(ProductSpuDO::getId, filter.keywordId());
                            }
                        })
                .eq(filter.status() != null, ProductSpuDO::getStatus, filter.status())
                .ne(ProductSpuDO::getStatus, "DELETED")
                .eq(filter.categoryId() != null, ProductSpuDO::getCategoryId, filter.categoryId())
                .eq(filter.brandId() != null, ProductSpuDO::getBrandId, filter.brandId());
    }
}
