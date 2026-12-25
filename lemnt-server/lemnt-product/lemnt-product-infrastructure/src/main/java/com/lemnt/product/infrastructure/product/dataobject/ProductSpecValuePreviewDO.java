package com.lemnt.product.infrastructure.product.dataobject;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ProductSpecValuePreviewDO {
    private Long specId;
    private String name;
    private long valueCount;
}
