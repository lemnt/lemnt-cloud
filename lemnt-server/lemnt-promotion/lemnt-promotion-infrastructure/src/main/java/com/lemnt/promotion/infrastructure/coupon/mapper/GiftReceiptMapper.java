package com.lemnt.promotion.infrastructure.coupon.mapper;

import com.lemnt.promotion.domain.coupon.model.GiftReceipt;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface GiftReceiptMapper {
    void register(
            @Param("orderNo") String no,
            @Param("memberId") Long member,
            @Param("templateId") Long template,
            @Param("sequence") List<Integer> seq,
            @Param("historicalOperator") Long historicalOperator);

    void markRefund(
            @Param("orderNo") String no,
            @Param("memberId") Long member,
            @Param("scope") String scope);

    boolean hasRefund(String no);

    boolean recalling(
            @Param("no") String no,
            @Param("template") Long template,
            @Param("member") Long member,
            @Param("sequence") Integer sequence);

    int decide(
            @Param("id") long id,
            @Param("operator") long operator,
            @Param("choice") String choice,
            @Param("note") String note);

    GiftReceipt get(long id);

    GiftReceipt lock(long id);

    GiftReceipt.Fact issued(GiftReceipt row);

    int finish(
            @Param("id") long id,
            @Param("state") String state,
            @Param("reason") String reason,
            @Param("couponId") Long couponId,
            @Param("operatorId") Long operatorId);

    void defer(@Param("id") long id, @Param("expectedAttempts") int expectedAttempts);

    List<Long> due(@Param("orderNo") String no, @Param("limit") int limit);

    List<GiftReceipt> list(
            @Param("orderNo") String no,
            @Param("state") String state,
            @Param("offset") long offset,
            @Param("limit") int limit);

    long count(@Param("orderNo") String no, @Param("state") String state);
}
