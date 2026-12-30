package com.lemnt.promotion.infrastructure.promotion.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lemnt.promotion.infrastructure.promotion.dataobject.KefuMessageDO;

import org.apache.ibatis.annotations.Mapper;

/** 客服消息表 CRUD。 */
@Mapper
public interface KefuMessageMapper extends BaseMapper<KefuMessageDO> {
    KefuMessageDO lockReceipt(
            @org.apache.ibatis.annotations.Param("conversationId") Long conversationId,
            @org.apache.ibatis.annotations.Param("senderType") int senderType,
            @org.apache.ibatis.annotations.Param("senderId") Long senderId,
            @org.apache.ibatis.annotations.Param("requestId") String requestId);
}
