package com.lemnt.product.adapter.admin.product.req;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.io.Serializable;
import java.util.List;

/** 商品SPU创建请求。 */
@Schema(description = "ProductSpuCreateReq")
public record ProductSpuCreateReq(
        @Schema(description = "创建请求编号，同一草稿重试必须复用")
                @NotBlank
                @Pattern(regexp = "[A-Za-z0-9_-]{1,40}")
                String requestNo,
        @Schema(description = "SPU编码") @Size(max = 64) String code,
        @Schema(description = "商品名称") @NotBlank @Size(max = 200) String name,
        @Schema(description = "分类编号") @NotNull @Positive Long categoryId,
        @Schema(description = "品牌编号") @Positive Long brandId,
        @Schema(description = "商品描述") @Size(max = 65535) String description,
        @Schema(description = "主图URL") @Size(max = 500) String image,
        @Schema(description = "SKU列表，1至100项") @NotEmpty @Size(max = 100)
                List<@Valid @NotNull ProductSkuCreateReq> skus,
        @Schema(description = "配送方式，1 快递、2 自提；空集合为未配置") @NotNull @Size(max = 2)
                List<@NotNull @Min(1) @Max(2) Integer> deliveryTypes,
        @Schema(description = "快递运费模板编号") @Positive Long deliveryTemplateId,
        @Schema(description = "商品关键字") @Size(max = 255) String keyword,
        @Schema(description = "商品简介") @Size(max = 128) String introduction,
        @Schema(description = "商品轮播图，最多5张") @NotNull @Size(max = 5)
                List<@NotBlank @Size(max = 500) String> sliderPicUrls,
        @Schema(description = "排序，数值越大越靠前") @NotNull @Min(0) Integer sort,
        @Schema(description = "兼容旧请求，忽略传值，不计入实际净销量", deprecated = true) @Min(0) Integer virtualSalesCount,
        @Schema(description = "规格模式：false单规格、true多规格，历史未知为null") Boolean specType,
        @Schema(description = "每个订单行赠送积分数量，0不赠送") @Min(0) Integer giveIntegral,
        @Schema(description = "启用 SKU 固定佣金；为空时历史未配置") Boolean subCommissionType,
        @Schema(description = "有序展示参数；旧请求省略保留原值，空列表清空") @Size(max = 30)
                List<@NotNull @Valid ProductParameterReq> parameters)
        implements Serializable {
    /** 只为已完成回执匹配旧页面默认 0 与新页面未传值；不改客户端原始请求。 */
    public ProductSpuCreateReq withLegacySalesDefault(Integer value) {
        return new ProductSpuCreateReq(
                requestNo, code, name, categoryId, brandId, description, image, skus, deliveryTypes,
                deliveryTemplateId, keyword, introduction, sliderPicUrls, sort, value, specType,
                giveIntegral, subCommissionType, parameters);
    }
}
