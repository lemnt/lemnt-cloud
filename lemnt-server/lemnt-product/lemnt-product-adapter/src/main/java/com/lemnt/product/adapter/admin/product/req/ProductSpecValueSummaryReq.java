package com.lemnt.product.adapter.admin.product.req;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.io.Serializable;
import java.util.List;

@Schema(description = "规格值批量摘要请求")
public record ProductSpecValueSummaryReq(
        @Schema(description = "规格项ID列表，最多100项") @NotEmpty @Size(max = 100)
                List<@Positive Long> specIds)
        implements Serializable {}
