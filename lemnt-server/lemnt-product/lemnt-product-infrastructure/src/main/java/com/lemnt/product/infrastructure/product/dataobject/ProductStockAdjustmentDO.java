package com.lemnt.product.infrastructure.product.dataobject;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.experimental.Accessors;

@Data
@Accessors(chain = true)
@TableName("product_stock_adjustment")
public class ProductStockAdjustmentDO {
    @TableId(type = IdType.AUTO)
    private Long id;

    private String requestNo;
    private Long spuId;
    private Long skuId;
    private Long operatorId;
    private Integer expectedStock;
    private Integer delta;
    private String reason;
    private Boolean applied;
    private Integer resultingStock;
    private String message;
}
