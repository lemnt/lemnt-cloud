package com.lemnt.product.infrastructure.product.gateway;

import com.lemnt.product.domain.product.gateway.ProductStockAdjustmentGateway;
import com.lemnt.product.domain.product.model.ProductStockAdjustment;
import com.lemnt.product.infrastructure.product.dataobject.ProductStockAdjustmentDO;
import com.lemnt.product.infrastructure.product.mapper.ProductStockAdjustmentMapper;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class ProductStockAdjustmentGatewayImpl implements ProductStockAdjustmentGateway {
    private final ProductStockAdjustmentMapper mapper;

    @Override
    public ProductStockAdjustment lock(String requestNo, Long skuId) {
        var row = mapper.lock(requestNo, skuId);
        return row == null
                ? null
                : new ProductStockAdjustment(
                        row.getRequestNo(),
                        row.getSpuId(),
                        row.getSkuId(),
                        row.getOperatorId(),
                        row.getExpectedStock(),
                        row.getDelta(),
                        row.getReason(),
                        row.getApplied(),
                        row.getResultingStock(),
                        row.getMessage());
    }

    @Override
    public void insert(ProductStockAdjustment value) {
        if (mapper.insert(
                        new ProductStockAdjustmentDO()
                                .setRequestNo(value.requestNo())
                                .setSpuId(value.spuId())
                                .setSkuId(value.skuId())
                                .setOperatorId(value.operatorId())
                                .setExpectedStock(value.expectedStock())
                                .setDelta(value.delta())
                                .setReason(value.reason())
                                .setApplied(value.applied())
                                .setResultingStock(value.resultingStock())
                                .setMessage(value.message()))
                != 1) {
            throw new IllegalStateException("库存调整台账登记失败");
        }
    }
}
