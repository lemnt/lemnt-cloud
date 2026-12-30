package com.lemnt.promotion.infrastructure.promotion.dataobject;

import com.baomidou.mybatisplus.annotation.FieldStrategy;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import lombok.Data;

import java.time.LocalDateTime;

/** 装修模板持久化对象。 */
@Data
@TableName("promotion_diy_template")
public class DiyTemplateDO {
    @TableId(type = IdType.ASSIGN_ID)
    private Long id;

    private String name;

    // 只允许发布/回滚的专用更新写入兼容镜像及历史时间。
    @TableField(updateStrategy = FieldStrategy.NEVER)
    private Boolean used;

    @TableField(updateStrategy = FieldStrategy.NEVER)
    private LocalDateTime usedTime;

    private String remark;
    private String previewPicUrls;
    private String property;
}
