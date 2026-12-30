package com.lemnt.promotion.infrastructure.promotion.dataobject;

import lombok.Data;

/** 发布指针和完整性检查的同一查询结果。 */
@Data
public class DiyPublicationStateDO {
    private Long releaseId;
    private Long existingTemplateId;
    private Boolean missingBootstrap;
}
