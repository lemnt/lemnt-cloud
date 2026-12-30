package com.lemnt.product.adapter.admin.product.res;

import io.swagger.v3.oas.annotations.media.Schema;

import java.io.Serializable;
import java.time.LocalDateTime;
import java.util.List;

/** 商品SPU响应。 */
@Schema(description = "Spu响应")
public record ProductSpuDetailRes(
        @Schema(description = "编号") Long id,
        @Schema(description = "编码") String code,
        @Schema(description = "名称") String name,
        @Schema(description = "分类编号") Long categoryId,
        @Schema(description = "品牌编号") Long brandId,
        @Schema(description = "描述") String description,
        @Schema(description = "图片URL") String image,
        @Schema(description = "状态") String status,
        @Schema(description = "SKU列表，分页列表时为空，详情包含完整SKU") List<ProductSkuRes> skus,
        @Schema(description = "配送方式，1 快递、2 自提") List<Integer> deliveryTypes,
        @Schema(description = "运费模板编号") Long deliveryTemplateId,
        @Schema(description = "商品关键字") String keyword,
        @Schema(description = "商品简介") String introduction,
        @Schema(description = "轮播图地址，按显示顺序返回") List<String> sliderPicUrls,
        @Schema(description = "排序，数值越大越靠前") Integer sort,
        @Schema(description = "只读历史值；不计入商城展示、排序或实际净销量", deprecated = true) Integer virtualSalesCount,
        @Schema(description = "规格模式：false单规格、true多规格，历史未知为null") Boolean specType,
        @Schema(description = "每个订单行赠送积分，历史未设置为空") Integer giveIntegral,
        @Schema(description = "启用 SKU 固定佣金；为空时历史未配置") Boolean subCommissionType,
        @Schema(description = "商品编辑版本，提交时原样传回") Long editVersion,
        @Schema(description = "展示参数") List<Parameter> parameters,
        @Schema(description = "全部未删除 SKU 的最低售价（元）") String price,
        @Schema(description = "全部未删除 SKU 的可用库存合计") Long stock,
        @Schema(description = "实际净销量") Integer salesCount,
        @Schema(description = "真实创建时间，历史未知返回 null") LocalDateTime createTime)
        implements Serializable {
    public record Parameter(String name, String value) implements Serializable {}

    /**
     * 历史快照缺少配送字段，读取时保留未配置状态。
     */
    public ProductSpuDetailRes(
            Long id,
            String code,
            String name,
            Long categoryId,
            Long brandId,
            String description,
            String image,
            String status,
            List<ProductSkuRes> skus) {
        this(
                id,
                code,
                name,
                categoryId,
                brandId,
                description,
                image,
                status,
                skus,
                List.of(),
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                List.of(),
                null,
                null,
                null,
                null);
    }
}
