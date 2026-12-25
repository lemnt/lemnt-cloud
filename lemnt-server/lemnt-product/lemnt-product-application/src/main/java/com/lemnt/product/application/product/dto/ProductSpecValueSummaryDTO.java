package com.lemnt.product.application.product.dto;

import java.io.Serializable;
import java.util.List;

public record ProductSpecValueSummaryDTO(Long specId, long valueCount, List<String> previewValues)
        implements Serializable {}
