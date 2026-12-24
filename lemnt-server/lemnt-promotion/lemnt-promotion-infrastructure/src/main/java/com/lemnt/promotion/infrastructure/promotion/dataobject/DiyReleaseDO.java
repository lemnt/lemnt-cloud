package com.lemnt.promotion.infrastructure.promotion.dataobject;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import lombok.Data;

import java.time.LocalDateTime;

/** 不可变模板版本快照。 */
@Data
@TableName("promotion_diy_release")
public class DiyReleaseDO {
    @TableId(type = IdType.AUTO)
    private Long id;

    private Long templateId;
    private Integer versionNo;
    private LocalDateTime publishedTime;
    private String name;
    private String remark;
    private String previewPicUrls;
    private String property;
}
