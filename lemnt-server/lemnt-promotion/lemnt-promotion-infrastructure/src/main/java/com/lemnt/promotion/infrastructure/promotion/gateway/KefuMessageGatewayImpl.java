package com.lemnt.promotion.infrastructure.promotion.gateway;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.lemnt.promotion.domain.promotion.gateway.KefuMessageGateway;
import com.lemnt.promotion.domain.promotion.model.KefuMessage;
import com.lemnt.promotion.infrastructure.promotion.converter.KefuConverter;
import com.lemnt.promotion.infrastructure.promotion.dataobject.KefuMessageDO;
import com.lemnt.promotion.infrastructure.promotion.mapper.KefuMessageMapper;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

/** 客服消息表查询与已读状态更新。 */
@Component
@RequiredArgsConstructor
public class KefuMessageGatewayImpl implements KefuMessageGateway {
    private final KefuMessageMapper mapper;

    @Override
    public KefuMessage save(KefuMessage value, String requestId) {
        var row = KefuConverter.row(value);
        row.setRequestId(requestId);
        mapper.insert(row);
        return KefuConverter.model(row);
    }

    @Override
    public LocalDateTime cursorTime(Long conversationId, Long id) {
        var row =
                mapper.selectOne(
                        Wrappers.<KefuMessageDO>lambdaQuery()
                                .select(KefuMessageDO::getCreateTime)
                                .eq(KefuMessageDO::getConversationId, conversationId)
                                .eq(KefuMessageDO::getId, id));
        return row == null ? null : row.getCreateTime();
    }

    @Override
    public List<KefuMessage> list(
            Long conversationId, LocalDateTime beforeTime, Long beforeId, int limit) {
        return mapper
                .selectList(
                        Wrappers.<KefuMessageDO>lambdaQuery()
                                .eq(KefuMessageDO::getConversationId, conversationId)
                                .and(
                                        beforeTime != null,
                                        w -> {
                                            w.lt(KefuMessageDO::getCreateTime, beforeTime);
                                            if (beforeId != null) {
                                                w.or().eq(KefuMessageDO::getCreateTime, beforeTime)
                                                        .lt(KefuMessageDO::getId, beforeId);
                                            }
                                        })
                                .orderByDesc(KefuMessageDO::getCreateTime)
                                .orderByDesc(KefuMessageDO::getId)
                                .last("LIMIT " + limit))
                .stream()
                .map(KefuConverter::model)
                .toList();
    }

    @Override
    public boolean markRead(Long conversationId, int readerType) {
        mapper.update(
                null,
                Wrappers.<KefuMessageDO>lambdaUpdate()
                        .eq(KefuMessageDO::getConversationId, conversationId)
                        .ne(KefuMessageDO::getSenderType, readerType)
                        .eq(KefuMessageDO::getReadStatus, false)
                        .set(KefuMessageDO::getReadStatus, true));
        return true;
    }

    @Override
    public long unreadCount(Long conversationId, int readerType) {
        return mapper.selectCount(
                Wrappers.<KefuMessageDO>lambdaQuery()
                        .eq(KefuMessageDO::getConversationId, conversationId)
                        .ne(KefuMessageDO::getSenderType, readerType)
                        .eq(KefuMessageDO::getReadStatus, false));
    }

    @Override
    public KefuMessage lockReceipt(
            Long conversationId, int senderType, Long senderId, String requestId) {
        return KefuConverter.model(
                mapper.lockReceipt(conversationId, senderType, senderId, requestId));
    }
}
