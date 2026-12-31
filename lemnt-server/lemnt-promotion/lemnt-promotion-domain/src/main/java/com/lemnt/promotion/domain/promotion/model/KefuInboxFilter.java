package com.lemnt.promotion.domain.promotion.model;

import java.util.List;

/** 数据库查询条件。关键词仅用于本次受保护的查询，不写日志或浏览器存储。 */
public record KefuInboxFilter(
        boolean unreadOnly, String keyword, List<Long> nicknameIds, long offset, int limit) {}
