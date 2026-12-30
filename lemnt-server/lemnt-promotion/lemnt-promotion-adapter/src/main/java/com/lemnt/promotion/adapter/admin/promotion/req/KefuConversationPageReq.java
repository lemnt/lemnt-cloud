package com.lemnt.promotion.adapter.admin.promotion.req;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record KefuConversationPageReq(
        @NotNull @Min(1) Integer pageNum,
        @NotNull @Min(1) @Max(100) Integer pageSize,
        boolean unreadOnly,
        @Size(max = 80) String keyword) {}
