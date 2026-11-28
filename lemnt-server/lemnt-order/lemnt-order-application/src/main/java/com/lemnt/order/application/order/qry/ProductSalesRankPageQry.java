package com.lemnt.order.application.order.qry;

import java.io.Serializable;
import java.time.LocalDate;

/**
 * 商品销售排行分页查询。
 *
 * @param from 起始自然日，含
 * @param until 结束自然日，不含
 * @param sort 排序维度：QUANTITY 件数、AMOUNT 金额
 * @param pageNum 页码，从1开始
 * @param pageSize 页大小，上限100
 */
public record ProductSalesRankPageQry(
        LocalDate from, LocalDate until, String sort, Integer pageNum, Integer pageSize)
        implements Serializable {}
