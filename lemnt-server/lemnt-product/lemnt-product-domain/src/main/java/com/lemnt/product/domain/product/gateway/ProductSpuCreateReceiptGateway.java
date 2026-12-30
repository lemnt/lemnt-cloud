package com.lemnt.product.domain.product.gateway;

import com.lemnt.product.domain.product.model.ProductSpu;
import com.lemnt.product.domain.product.model.ProductSpuCreateReceipt;

/** 以管理员和稳定草稿编号隔离创建请求，与商品写入同事务。 */
public interface ProductSpuCreateReceiptGateway {
    void createIfAbsent(Long operatorId, String requestNo, String fingerprint);

    ProductSpuCreateReceipt lock(Long operatorId, String requestNo);

    void complete(Long operatorId, String requestNo, ProductSpu result);
}
