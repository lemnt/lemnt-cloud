package com.lemnt.member.infrastructure.member.dataobject;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import lombok.Data;
import lombok.experimental.Accessors;

import java.time.LocalDateTime;

/**
 * member_benefit_action 表数据对象。
 */
@Data
@Accessors(chain = true)
@TableName("member_benefit_action")
public class BenefitActionDO {

    @TableId(type = IdType.AUTO)
    private Long id;

    /** 交易订单业务编号。 */
    private String orderNo;

    /** 动作业务键；支付动作为订单号，售后动作为售后单号。 */
    private String bizKey;

    /** 权益动作：PAID、AFTER_SALE。 */
    private String action;

    /** 请求内容规范化SHA256。 */
    private String snapshotHash;

    private LocalDateTime createTime;
}
