package com.lemnt.product.domain.product.model;

/** 公开评价按综合评分分组；没有数据时四项均为零。 */
public record ProductCommentCounts(long total, long good, long neutral, long poor) {
    public static ProductCommentCounts empty() {
        return new ProductCommentCounts(0L, 0L, 0L, 0L);
    }
}
