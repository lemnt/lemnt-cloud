package com.lemnt.product.adapter.admin.product.req;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.io.Serializable;

@Schema(description = "商品展示参数，不属于销售规格")
public record ProductParameterReq(
        @NotBlank @Size(max = 40) String name,
        @NotBlank @Size(max = 200) String value) implements Serializable {}
