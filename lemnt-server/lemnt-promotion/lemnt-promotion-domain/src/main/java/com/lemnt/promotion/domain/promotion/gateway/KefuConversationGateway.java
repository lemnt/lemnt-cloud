package com.lemnt.promotion.domain.promotion.gateway;

import com.lemnt.promotion.domain.promotion.model.KefuConversation;
import com.lemnt.promotion.domain.promotion.model.KefuInboxFilter;

import java.time.LocalDateTime;
import java.util.List;

/** 客服会话存储契约。 */
public interface KefuConversationGateway {
    KefuConversation findByUserId(Long userId);

    KefuConversation find(Long id);

    /** 先锁所属会话，再改消息明细及未读投影。 */
    KefuConversation lock(Long id);

    KefuConversation lockOrCreate(Long userId, LocalDateTime now);

    /** 管理端可见会话，置顶优先、最后消息时间倒序。 */
    List<KefuConversation> listVisible();

    /** 更新最后消息；会员发送时管理员未读数加一，并恢复被管理员删除的会话。 */
    boolean updateLastMessage(
            Long id, LocalDateTime time, String content, Integer contentType, boolean fromMember);

    boolean clearAdminUnread(Long id);

    boolean setPinned(Long id, boolean pinned);

    boolean setAdminDeleted(Long id, boolean deleted);

    List<KefuConversation> page(KefuInboxFilter f);

    long count(KefuInboxFilter f);
}
