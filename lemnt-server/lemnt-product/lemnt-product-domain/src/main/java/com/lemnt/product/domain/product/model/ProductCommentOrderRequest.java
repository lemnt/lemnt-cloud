package com.lemnt.product.domain.product.model;

import java.util.List;

/**
 * 请求交易服务核验购买事实并编排评价。
 */
public record ProductCommentOrderRequest(
        Long memberId,
        String orderNo,
        Long skuId,
        Long orderItemId,
        Integer score,
        String content,
        Integer descriptionScores,
        Integer benefitScores,
        Boolean anonymous,
        List<String> picUrls) {}
