package com.lemnt.promotion.infrastructure.promotion.mapper;

import com.lemnt.promotion.infrastructure.promotion.dataobject.KefuConversationDO;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;

/** 客服会话表 CRUD。 */
@Mapper
public interface KefuConversationMapper extends BaseMapper<KefuConversationDO> {
    int ensureExists(
            @Param("id") Long id, @Param("userId") Long userId, @Param("now") LocalDateTime now);

    KefuConversationDO lockId(@Param("id") Long id);

    KefuConversationDO lockUser(@Param("userId") Long userId);
}
