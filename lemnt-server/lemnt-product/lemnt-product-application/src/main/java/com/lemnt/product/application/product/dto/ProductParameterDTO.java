package com.lemnt.product.application.product.dto;

import com.lemnt.product.domain.product.model.ProductParameter;

import java.io.Serializable;
import java.util.List;

/** 从真实 SPU 资料读取的展示参数，与 SKU 规格独立。 */
public record ProductParameterDTO(String name, String value) implements Serializable {
    public static List<ProductParameterDTO> from(List<ProductParameter> parameters) {
        return parameters == null ? List.of() : parameters.stream()
                .map(row -> new ProductParameterDTO(row.name(), row.value())).toList();
    }
}
