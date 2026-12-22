package com.lemnt.order.domain.order.model;

/** 以本表自增主键翻页，业务号用于调用原幂等操作。 */
public record RecoveryCandidate(long id, String bizNo) {}
