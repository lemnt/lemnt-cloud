package com.lemnt.product.infrastructure.product.dataobject;

import lombok.Data;

/** 仅通过专用 Mapper 按复合业务主键读写。 */
@Data
public class ProductSpuCreateReceiptDO {
    private String fingerprint;
    private String resultJson;
}
