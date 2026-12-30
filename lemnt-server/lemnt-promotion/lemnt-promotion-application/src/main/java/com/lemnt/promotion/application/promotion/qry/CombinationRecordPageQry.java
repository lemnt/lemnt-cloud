package com.lemnt.promotion.application.promotion.qry;

/**
 * 拼团记录分页查询。
 */
public record CombinationRecordPageQry(
        Long userId, Long activityId, Integer status, Long headId, String spuName, Integer pageNum, Integer pageSize) {
    public CombinationRecordPageQry(Long userId, Long activityId, Integer status, Long headId, Integer pageNum, Integer pageSize) {
        this(userId, activityId, status, headId, null, pageNum, pageSize);
    }
}
