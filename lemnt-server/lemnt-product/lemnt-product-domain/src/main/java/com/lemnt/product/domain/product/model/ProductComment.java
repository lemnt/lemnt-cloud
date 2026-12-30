package com.lemnt.product.domain.product.model;

import java.io.Serializable;
import java.time.LocalDateTime;
import java.util.List;

/** 商品评价与保存时资料；历史缺失字段保持null。 */
public record ProductComment(
        Long id,
        Long spuId,
        Long skuId,
        String orderNo,
        Long memberId,
        Integer score,
        String content,
        boolean visible,
        String replyContent,
        Long replyUserId,
        LocalDateTime replyTime,
        LocalDateTime createTime,
        Integer descriptionScores,
        Integer benefitScores,
        List<String> picUrls,
        Boolean anonymous,
        String userNickname,
        String userAvatar,
        Long orderId,
        String spuName,
        String skuPicUrl,
        List<Spec> skuProperties,
        boolean replyStatus,
        Long orderItemId)
        implements Serializable {
    /** 兼容历史订单号；无会员或无购买凭据的行只供后台审计，不回查或推断归属。 */
    public boolean buyerSourced() {
        return memberId != null
                && memberId > 0
                && content != null
                && !content.isBlank()
                && ((orderItemId != null && orderItemId > 0)
                        || (orderNo != null && !orderNo.isBlank()));
    }

    /** 历史评价缺少细分评分与会员商品快照，不反推或补当前资料。 */
    public ProductComment(
            Long id,
            Long spuId,
            Long skuId,
            String orderNo,
            Long memberId,
            Integer score,
            String content,
            boolean visible,
            String replyContent,
            Long replyUserId,
            LocalDateTime replyTime,
            LocalDateTime createTime) {
        this(
                id,
                spuId,
                skuId,
                orderNo,
                memberId,
                score,
                content,
                visible,
                replyContent,
                replyUserId,
                replyTime,
                createTime,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                replyContent != null,
                null);
    }

    public ProductComment {
        picUrls = picUrls == null ? null : List.copyOf(picUrls);
        skuProperties = skuProperties == null ? null : List.copyOf(skuProperties);
    }

    /** 保存时的规格值，不关联当前字典进行回填。 */
    public record Spec(Long specId, String specName, Long specValueId, String specValueName)
            implements Serializable {}
}
