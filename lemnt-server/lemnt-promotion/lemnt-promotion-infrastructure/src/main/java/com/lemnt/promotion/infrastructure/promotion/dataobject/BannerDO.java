package com.lemnt.promotion.infrastructure.promotion.dataobject;

import com.baomidou.mybatisplus.annotation.FieldStrategy;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import lombok.Data;

/**
 * Banner 持久化对象。
 */
@Data
@TableName("promotion_banner")
public class BannerDO {
    @TableId(type = IdType.ASSIGN_ID)
    private Long id;

    private String title;
    private String url;
    private String picUrl;
    private Integer sort;
    private Integer status;
    private Integer position;
    private String memo;
    // 编辑元数据不能把查询时的旧计数覆盖到并发点击后的行。
    @TableField(updateStrategy = FieldStrategy.NEVER)
    private Integer browseCount;
}
