package com.lemnt.product.adapter.admin.product.req;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.*;

import java.io.Serializable;
import java.math.BigDecimal;

/**
 * 商品SKU更新请求。
 */
@Schema(description = "ProductSkuUpdateReq")
public record ProductSkuUpdateReq(
        @Schema(description = "SKU名称") @NotBlank @Size(max = 200) String name,
        @Schema(description = "销售价，元") @NotNull @DecimalMin("0") @Digits(integer = 17, fraction = 2)
                BigDecimal price,
        @Schema(description = "SKU图片URL") @Size(max = 500) String image)
        implements Serializable {}
