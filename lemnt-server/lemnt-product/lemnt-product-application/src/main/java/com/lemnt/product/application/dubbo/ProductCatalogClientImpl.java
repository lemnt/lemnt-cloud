package com.lemnt.product.application.dubbo;

import com.lemnt.common.core.utils.JsonUtils;
import com.lemnt.product.application.product.service.ProductInventoryService;
import com.lemnt.product.client.ProductCatalogClient;
import com.lemnt.product.client.bo.StockReservationQueryBo;
import com.lemnt.product.client.dto.ProductBrokeragePriceDTO;
import com.lemnt.product.client.dto.ProductFixedCommissionDTO;
import com.lemnt.product.client.dto.ProductSaleLineDTO;
import com.lemnt.product.client.dto.ProductSkuBriefDTO;
import com.lemnt.product.client.dto.ProductSnapshotDTO;
import com.lemnt.product.client.dto.ProductSpuBriefDTO;
import com.lemnt.product.client.dto.StockReservationDTO;
import com.lemnt.product.domain.event.gateway.MessageInboxGateway;
import com.lemnt.product.domain.product.gateway.ProductCatalogGateway;
import com.lemnt.product.domain.product.gateway.ProductSkuGateway;
import com.lemnt.product.domain.product.gateway.ProductSpuGateway;
import com.lemnt.product.domain.product.model.ProductSku;
import com.lemnt.product.domain.product.model.ProductSnapshot;
import com.lemnt.product.domain.product.model.ProductSpu;

import org.apache.dubbo.config.annotation.DubboService;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;

/**
 * 商品目录客户端实现。
 */
@DubboService
@RequiredArgsConstructor
public class ProductCatalogClientImpl implements ProductCatalogClient {
    private final ProductCatalogGateway productCatalogGateway;
    private final ProductInventoryService productInventoryService;
    private final ProductSkuGateway skuGateway;
    private final ProductSpuGateway spuGateway;
    private final MessageInboxGateway inbox;

    @Override
    public ProductSkuBriefDTO catalogSku(Long id) {
        return sku(skuGateway.catalogSku(id));
    }

    @Override
    public List<ProductSkuBriefDTO> catalogSkus(Long spuId) {
        return skuGateway.catalogSkus(spuId).stream().map(this::sku).toList();
    }

    @Override
    public List<ProductSkuBriefDTO> skusBySpuIds(List<Long> ids) {
        return skuGateway.skusBySpuIds(ids).stream().map(this::sku).toList();
    }

    @Override
    public ProductSpuBriefDTO findSpu(Long id) {
        return spu(spuGateway.findSpu(id));
    }

    @Override
    public List<ProductSpuBriefDTO> findSpus(List<Long> ids) {
        return spuGateway.findSpus(ids).stream().map(this::spu).toList();
    }

    private ProductSpuBriefDTO spu(ProductSpu value) {
        return value == null
                ? null
                : new ProductSpuBriefDTO(
                        value.id(),
                        value.name(),
                        value.categoryId(),
                        value.image(),
                        value.status(),
                        value.giveIntegral());
    }

    private ProductSkuBriefDTO sku(ProductSku value) {
        return value == null
                ? null
                : new ProductSkuBriefDTO(
                        value.id(),
                        value.spuId(),
                        value.code(),
                        value.name(),
                        value.price(),
                        value.stock(),
                        value.image(),
                        value.specs().stream()
                                .map(
                                        spec ->
                                                new ProductSnapshotDTO.Spec(
                                                        spec.specId(),
                                                        spec.specName(),
                                                        spec.specValueId(),
                                                        spec.specValueName()))
                                .toList(),
                        value.status(),
                        value.weight(),
                        value.volume());
    }

    @Override
    public StockReservationDTO reservationStatus(StockReservationQueryBo query) {
        if (query == null) throw new IllegalArgumentException("预占查询条件不能为空");
        var value = productInventoryService.reservationStatus(query.reservationNo(), query.skuId());
        return value == null
                ? null
                : new StockReservationDTO(
                        value.reservationNo(),
                        value.productId(),
                        value.quantity(),
                        value.status(),
                        value.sourceNo());
    }

    @Override
    public void returnStock(String orderNo, String afterSaleNo, Long skuId, Integer quantity) {
        productInventoryService.returnStock(orderNo, afterSaleNo, skuId, quantity);
    }

    @Override
    public ProductSnapshotDTO findOnShelf(Long id) {
        return toDTO(productCatalogGateway.findOnShelf(id));
    }

    @Override
    public List<ProductSnapshotDTO> findOnShelfBatch(List<Long> ids) {
        var values = productCatalogGateway.findOnShelfBatch(ids);
        return ids.stream().map(values::get).filter(Objects::nonNull).map(this::toDTO).toList();
    }

    @Override
    public List<ProductFixedCommissionDTO> fixedCommissions(List<Long> skuIds) {
        if (skuIds == null
                || skuIds.isEmpty()
                || skuIds.size() > 100
                || skuIds.stream().anyMatch(id -> id == null || id <= 0)) {
            throw new IllegalArgumentException("固定佣金SKU编号不合法");
        }
        return skuGateway.fixedCommissions(skuIds).stream()
                .map(
                        value ->
                                new ProductFixedCommissionDTO(
                                        value.skuId(), value.first(), value.second()))
                .toList();
    }

    @Override
    public List<ProductBrokeragePriceDTO> brokeragePrices(Long spuId) {
        if (spuId == null || spuId <= 0) {
            throw new IllegalArgumentException("商品编号不合法");
        }
        return skuGateway.brokeragePrices(spuId).stream()
                .map(value -> new ProductBrokeragePriceDTO(value.price(), value.firstFixed()))
                .toList();
    }

    /**
     * 远程输出与结算读取相同的可信目录快照。
     */
    private ProductSnapshotDTO toDTO(ProductSnapshot value) {
        return value == null
                ? null
                : new ProductSnapshotDTO(
                        value.id(),
                        value.productCode(),
                        value.name(),
                        value.price(),
                        value.stock(),
                        value.spuId(),
                        value.spuName(),
                        value.specs() == null
                                ? null
                                : value.specs().stream()
                                        .map(
                                                snapshotProperty ->
                                                        new ProductSnapshotDTO.Spec(
                                                                snapshotProperty.specId(),
                                                                snapshotProperty.specName(),
                                                                snapshotProperty.specValueId(),
                                                                snapshotProperty.specValueName()))
                                        .toList(),
                        value.picUrl(),
                        value.deliveryTypes(),
                        value.deliveryTemplateId(),
                        value.weight(),
                        value.volume());
    }

    @Override
    public void cancelReservation(String reservationNo, Long id, Integer quantity) {
        productInventoryService.cancelReservation(reservationNo, id, quantity);
    }

    @Override
    public boolean reserveStock(String reservationNo, Long id, Integer quantity) {
        return productInventoryService.reserveStock(reservationNo, id, quantity);
    }

    @Override
    public void releaseStock(String reservationNo, Long id) {
        productInventoryService.releaseStock(reservationNo, id);
    }

    @Override
    public void confirmStock(String reservationNo, Long id) {
        productInventoryService.confirmStock(reservationNo, id);
    }

    /**
     * 支付成功确认销量。
     *
     * <p>锁序与后台编辑一致：按 SKU 编号升序处理，再由库存服务按行加锁，避免并发支付互相等待。
     * 幂等由预占行的 sales_recorded 标记保证，重复调用不会重复累加；
     * 历史无 SPU 归属的独立 SKU 只确认库存与 SKU 销量，不补造 SPU 销量主体。
     */
    @Override
    @Transactional(rollbackFor = Exception.class, isolation = Isolation.READ_COMMITTED)
    public void confirmSales(String orderNo, List<ProductSaleLineDTO> lines) {
        if (orderNo == null || orderNo.isBlank() || lines == null || lines.isEmpty()) {
            throw new IllegalArgumentException("销量确认参数不合法");
        }
        // 与事件处理器同名占位；占不到说明该订单销量已确认过。
        if (!inbox.begin(
                "product.order_paid.v1",
                orderNo,
                "ORDER_PAID",
                orderNo,
                JsonUtils.toJsonStr(lines))) {
            return;
        }
        Map<Long, Integer> quantities = new TreeMap<>();
        for (var line : lines) {
            if (line == null
                    || line.skuId() == null
                    || line.skuId() <= 0
                    || line.quantity() == null
                    || line.quantity() <= 0) {
                throw new IllegalArgumentException("销量确认行不合法");
            }
            quantities.merge(line.skuId(), line.quantity(), Math::addExact);
        }
        Map<Long, Integer> salesBySpu = new TreeMap<>();
        for (var entry : quantities.entrySet()) {
            var sku = skuGateway.catalogSku(entry.getKey());
            if (sku == null) throw new IllegalStateException("支付事实对应的商品SKU不存在");
            if (productInventoryService.confirmSale(orderNo, entry.getKey(), entry.getValue())) {
                skuGateway.addSales(entry.getKey(), entry.getValue());
                if (sku.spuId() != null) {
                    salesBySpu.merge(sku.spuId(), entry.getValue(), Math::addExact);
                }
            }
        }
        salesBySpu.forEach(spuGateway::addSales);
    }
}
