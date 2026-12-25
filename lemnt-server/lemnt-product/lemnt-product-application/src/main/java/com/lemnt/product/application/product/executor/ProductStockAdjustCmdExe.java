package com.lemnt.product.application.product.executor;

import com.lemnt.product.application.product.cmd.ProductStockAdjustCmd;
import com.lemnt.product.application.product.dto.ProductStockAdjustmentDTO;
import com.lemnt.product.domain.product.gateway.ProductSkuGateway;
import com.lemnt.product.domain.product.gateway.ProductSpuGateway;
import com.lemnt.product.domain.product.gateway.ProductStockAdjustmentGateway;
import com.lemnt.product.domain.product.gateway.ProductStockReservationGateway;
import com.lemnt.product.domain.product.model.ProductCatalogValidation;
import com.lemnt.product.domain.product.model.ProductStockAdjustment;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

import java.util.Objects;

/** 人工增减可用库存。独立命令使价格、规格及订单预占均不被修改。 */
@Component
@RequiredArgsConstructor
public class ProductStockAdjustCmdExe {
    private final ProductSkuGateway skuGateway;
    private final ProductSpuGateway spuGateway;
    private final ProductStockAdjustmentGateway adjustmentGateway;
    private final ProductStockReservationGateway reservationGateway;

    @Transactional(rollbackFor = Exception.class)
    public ProductStockAdjustmentDTO execute(ProductStockAdjustCmd cmd) {
        Objects.requireNonNull(cmd);
        ProductCatalogValidation.id(cmd.spuId());
        ProductCatalogValidation.id(cmd.skuId());
        ProductCatalogValidation.id(cmd.operatorId());
        if (cmd.requestNo() == null
                || !cmd.requestNo().matches("[a-zA-Z0-9_-]{1,40}")
                || cmd.expectedStock() == null
                || cmd.expectedStock() < 0
                || cmd.delta() == null
                || cmd.delta() == 0) {
            throw new IllegalArgumentException("库存调整参数不合法");
        }
        String reason = ProductCatalogValidation.text(cmd.reason(), 200, "调整原因");
        // 与商品编辑、回收保持相同 SPU -> SKU 加锁顺序；订单事务仍按 SKU 锁串行。
        var spu = spuGateway.lockSpu(cmd.spuId());
        var stock = skuGateway.lockById(cmd.skuId());
        // 幂等结果须先于状态与库存检查；即使已售出或商品已回收，重放也返回原结果。
        var previous = adjustmentGateway.lock(cmd.requestNo(), cmd.skuId());
        if (previous != null) {
            if (!cmd.spuId().equals(previous.spuId())
                    || !cmd.operatorId().equals(previous.operatorId())
                    || cmd.expectedStock() != previous.expectedStock()
                    || cmd.delta() != previous.delta()
                    || !reason.equals(previous.reason())) {
                throw new IllegalArgumentException("库存调整请求编号已用于不同操作");
            }
            return dto(previous);
        }
        var sku = skuGateway.catalogSku(cmd.skuId());
        if (stock == null || sku == null || !cmd.spuId().equals(sku.spuId())) {
            return new ProductStockAdjustmentDTO(
                    cmd.requestNo(), cmd.spuId(), cmd.skuId(), false, null, "SKU不属于当前商品或已不存在");
        }
        Integer current = stock.stock();
        long target = current == null ? -1 : (long) current + cmd.delta();
        String rejection = null;
        if (spu == null || !editable(spu.status()) || !editable(stock.status())) {
            rejection = "商品或SKU已回收/删除，不能调整库存";
        } else if (!Objects.equals(cmd.expectedStock(), current)) {
            rejection = "可用库存已变化，请重新读取并预览";
        } else if (target < 0 || target > Integer.MAX_VALUE) {
            rejection = "调整后的可用库存超出范围";
        } else if (target + reservationGateway.activeQuantity(cmd.skuId()) > Integer.MAX_VALUE) {
            rejection = "调整后库存未给订单预占释放保留足够空间";
        }
        if (rejection == null
                && !skuGateway.adjustAvailableStock(cmd.skuId(), current, (int) target)) {
            throw new IllegalStateException("调整失败，请使用原请求编号核验");
        }
        var result =
                new ProductStockAdjustment(
                        cmd.requestNo(),
                        cmd.spuId(),
                        cmd.skuId(),
                        cmd.operatorId(),
                        cmd.expectedStock(),
                        cmd.delta(),
                        reason,
                        rejection == null,
                        rejection == null ? Integer.valueOf((int) target) : current,
                        rejection == null ? "库存已调整" : rejection);
        // 拒绝结果也持久化，网络丢包后的重放不会在环境变化后意外扣减。
        adjustmentGateway.insert(result);
        return dto(result);
    }

    private static boolean editable(String status) {
        return "ON_SHELF".equals(status) || "OFF_SHELF".equals(status);
    }

    private static ProductStockAdjustmentDTO dto(ProductStockAdjustment value) {
        return new ProductStockAdjustmentDTO(
                value.requestNo(),
                value.spuId(),
                value.skuId(),
                value.applied(),
                value.resultingStock(),
                value.message());
    }
}
