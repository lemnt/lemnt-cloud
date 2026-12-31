package com.lemnt.promotion.domain.promotion.gateway;

import com.lemnt.promotion.domain.promotion.model.KefuMessage;

import java.time.LocalDateTime;
import java.util.List;

/** 客服消息存储契约。 */
public interface KefuMessageGateway {
    KefuMessage save(KefuMessage value, String requestId);

    /** 持有会话锁后，用当前读查询已提交的同作用域回执。 */
    KefuMessage lockReceipt(Long conversationId, int senderType, Long senderId, String requestId);

    /** 按 (create_time, id) 倒序查询；不传编号时保留旧的严格时间上界。 */
    List<KefuMessage> list(Long conversationId, LocalDateTime beforeTime, Long beforeId, int limit);

    /** 游标必须属于当前会话，其精确时间由数据库解析。 */
    LocalDateTime cursorTime(Long conversationId, Long id);

    /** 将对方发送的未读消息标记为已读。 */
    boolean markRead(Long conversationId, int readerType);

    long unreadCount(Long conversationId, int readerType);
}
