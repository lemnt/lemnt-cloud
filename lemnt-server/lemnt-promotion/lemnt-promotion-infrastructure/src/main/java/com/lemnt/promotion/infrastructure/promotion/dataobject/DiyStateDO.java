package com.lemnt.promotion.infrastructure.promotion.dataobject;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import lombok.Data;

/** 单例发布状态，仅包含当前生效版本编号。 */
@Data
@TableName("promotion_diy_state")
public class DiyStateDO {
    @TableId(type = IdType.INPUT)
    private Integer id;

    private Long releaseId;
}
