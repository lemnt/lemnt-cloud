package com.lemnt.product.adapter.app.product.res;

/** 与评价筛选标签一致，计数不包含隐藏/已删除记录。 */
public record ProductCommentCountsRes(long total, long good, long neutral, long poor) {}
