package com.lemnt.promotion.infrastructure.promotion.dataobject;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import lombok.Data;
import lombok.experimental.Accessors;

import java.time.LocalDateTime;

/**
 * promotion_resource_action 表数据对象。
 */
@Data
@Accessors(chain = true)
@TableName("promotion_resource_action")
public class ResourceActionDO {

    @TableId(type = IdType.AUTO)
    private Long id;

    /** 交易订单业务编号。 */
    private String orderNo;

    /** 动作业务键；订单级动作为订单号，售后动作为售后单号。 */
    private String bizKey;

    /** 资源动作：FENCE（订单资源锁）、LOCK、PAID、ROLLBACK、AFTER_SALE。 */
    private String action;

    /** 资源快照规范化SHA256。 */
    private String snapshotHash;

    private LocalDateTime createTime;
}
