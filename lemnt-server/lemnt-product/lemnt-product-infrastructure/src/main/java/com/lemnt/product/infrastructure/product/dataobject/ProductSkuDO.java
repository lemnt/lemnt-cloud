package com.lemnt.product.infrastructure.product.dataobject;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.lemnt.common.infrastructure.domain.BaseDO;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.experimental.Accessors;

import java.math.BigDecimal;

/**
 * 商品数据对象。
 */
@Data
@EqualsAndHashCode(callSuper = true)
@Accessors(chain = true)
@TableName("product_sku")
public class ProductSkuDO extends BaseDO {
    @TableId(type = IdType.AUTO)
    private Long id;

    /**
     * 所属 SPU 编号。
     */
    private Long spuId;

    /**
     * SPU 内的规格组合键。
     */
    private String variantKey;

    /**
     * 四字段规格列表JSON，编号和名称随SKU保存。
     */
    private String specs;

    private String productCode;
    private String name;
    private String description;
    private String mainImage;
    private BigDecimal price;
    private Integer stock;
    private Boolean visible;
    private Boolean defaultSelected;
    private String status;
    private BigDecimal weight;
    private BigDecimal volume;
    private BigDecimal marketPrice;
    private BigDecimal costPrice;
    private String barCode;
    private Long salesCount;
    private BigDecimal firstBrokeragePrice;
    private BigDecimal secondBrokeragePrice;
}
