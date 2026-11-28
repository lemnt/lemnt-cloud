package com.lemnt.promotion.application.promotion.qry;

/**
 * 砍价活动分页查询。
 */
public record BargainActivityPageQry(
        String name, Integer status, Integer pageNum, Integer pageSize) {}
