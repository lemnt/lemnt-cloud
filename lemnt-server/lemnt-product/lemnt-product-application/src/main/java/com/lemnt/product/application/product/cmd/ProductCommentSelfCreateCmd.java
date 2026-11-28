package com.lemnt.product.application.product.cmd;

import java.util.List;

/**
 * 后台自评输入，不携带购买关系或会员身份。
 */
public record ProductCommentSelfCreateCmd(
        String userNickname,
        String userAvatar,
        Long skuId,
        Integer descriptionScores,
        Integer benefitScores,
        String content,
        List<String> picUrls) {}
