package com.lemnt.product.application.product.executor;

import com.lemnt.product.application.product.converter.ProductSpecDTOConverter;
import com.lemnt.product.application.product.dto.ProductSpecValueDTO;
import com.lemnt.product.domain.product.gateway.ProductSpecValueGateway;
import com.lemnt.product.domain.product.model.ProductCatalogValidation;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 规格字典详情查询。
 */
@Component
@RequiredArgsConstructor
public class ProductSpecValueDetailQueryExe {
    private final ProductSpecValueGateway productSpecValueGateway;

    /**
     * 查询单条字典。
     */
    public ProductSpecValueDTO execute(Long id) {
        ProductCatalogValidation.id(id);
        return ProductSpecDTOConverter.value(productSpecValueGateway.find(id));
    }
}
