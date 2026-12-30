package com.lemnt.promotion.application.promotion.executor;

import com.lemnt.promotion.application.promotion.dto.KefuConversationDTO;
import com.lemnt.promotion.application.promotion.qry.KefuConversationPageQry;
import com.lemnt.promotion.application.promotion.service.KefuChatService;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Component;

import java.util.List;

/** 管理端客服会话列表执行器。 */
@Component
@RequiredArgsConstructor
public class KefuConversationListQueryExe {
    private final KefuChatService service;

    public List<KefuConversationDTO> execute() {
        return service.adminList();
    }

    public com.lemnt.common.domain.model.PageResult<KefuConversationDTO> page(
            KefuConversationPageQry q) {
        return service.adminPage(q);
    }
}
