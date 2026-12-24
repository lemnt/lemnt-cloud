package com.lemnt.promotion.application.promotion.cmd;

import java.io.Serializable;

public record DiyTemplateRollbackCmd(Long templateId, Long versionId) implements Serializable {}
