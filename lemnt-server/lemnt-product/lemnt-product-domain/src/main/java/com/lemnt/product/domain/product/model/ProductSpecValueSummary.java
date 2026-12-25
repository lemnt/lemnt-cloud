package com.lemnt.product.domain.product.model;

import java.util.List;

/** 已有规格值的真实数量与前3条预览。 */
public record ProductSpecValueSummary(Long specId, long valueCount, List<String> previewValues) {}
