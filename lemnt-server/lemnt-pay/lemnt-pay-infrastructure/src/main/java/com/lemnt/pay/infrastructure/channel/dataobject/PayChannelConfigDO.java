package com.lemnt.pay.infrastructure.channel.dataobject;

import com.baomidou.mybatisplus.annotation.*;
import com.lemnt.common.infrastructure.domain.BaseDO;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;

/**
 * pay_channel 数据对象。
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("pay_channel")
public class PayChannelConfigDO extends BaseDO {
    /**
     * 渠道配置编号。
     */
    @TableId(type = IdType.AUTO)
    private Long id;

    /**
     * 渠道别名。
     */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String alias;

    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String iconUrl;

    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String customFields;

    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String orderNotifyUrl;

    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String refundNotifyUrl;

    /**
     * 渠道编码，创建后不可修改。
     */
    private String code;

    /**
     * 状态，0 启用、1 停用。
     */
    private Integer status;

    /**
     * 渠道费率，百分比，0-100。
     */
    private BigDecimal feeRate;

    /**
     * 备注。
     */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String remark;

    /**
     * 渠道配置 JSON 文本。
     */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String config;

    /**
     * 逻辑删除标记。
     */
    @TableLogic(value = "0", delval = "1")
    private Boolean deleted;
}
