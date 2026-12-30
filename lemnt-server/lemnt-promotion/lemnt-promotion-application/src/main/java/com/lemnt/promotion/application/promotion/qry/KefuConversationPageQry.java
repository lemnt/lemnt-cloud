package com.lemnt.promotion.application.promotion.qry;

public record KefuConversationPageQry(
        Integer pageNum, Integer pageSize, boolean unreadOnly, String keyword) {}
