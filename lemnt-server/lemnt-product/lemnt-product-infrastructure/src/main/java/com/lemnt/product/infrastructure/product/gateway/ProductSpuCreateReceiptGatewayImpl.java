package com.lemnt.product.infrastructure.product.gateway;

import com.alibaba.fastjson2.JSON;
import com.lemnt.product.domain.product.gateway.ProductSpuCreateReceiptGateway;
import com.lemnt.product.domain.product.model.ProductSpu;
import com.lemnt.product.domain.product.model.ProductSpuCreateReceipt;
import com.lemnt.product.infrastructure.product.mapper.ProductSpuCreateReceiptMapper;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ProductSpuCreateReceiptGatewayImpl implements ProductSpuCreateReceiptGateway {
    private final ProductSpuCreateReceiptMapper mapper;

    @Override
    public void createIfAbsent(Long operatorId, String requestNo, String fingerprint) {
        mapper.createIfAbsent(operatorId, requestNo, fingerprint);
    }

    @Override
    public ProductSpuCreateReceipt lock(Long operatorId, String requestNo) {
        var row = mapper.lock(operatorId, requestNo);
        if (row == null) {
            throw new IllegalStateException("商品创建请求占位不存在");
        }
        return new ProductSpuCreateReceipt(
                row.getFingerprint(),
                row.getResultJson() == null
                        ? null
                        : JSON.parseObject(row.getResultJson(), ProductSpu.class));
    }

    @Override
    public void complete(Long operatorId, String requestNo, ProductSpu result) {
        if (mapper.complete(operatorId, requestNo, JSON.toJSONString(result)) != 1) {
            throw new IllegalStateException("商品创建回执未写入");
        }
    }
}
