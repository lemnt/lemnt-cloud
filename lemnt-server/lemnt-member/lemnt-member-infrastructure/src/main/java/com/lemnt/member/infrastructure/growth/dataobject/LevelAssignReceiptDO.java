package com.lemnt.member.infrastructure.growth.dataobject;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.experimental.Accessors;

/** 等级分配幂等回执，不作为经验变动记录展示。 */
@Data
@Accessors(chain = true)
@TableName("member_level_assign_receipt")
public class LevelAssignReceiptDO {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long userId;
    private String requestNo;
    private String audit;
}
