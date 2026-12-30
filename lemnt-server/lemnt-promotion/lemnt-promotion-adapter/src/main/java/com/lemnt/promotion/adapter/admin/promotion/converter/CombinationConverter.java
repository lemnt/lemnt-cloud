package com.lemnt.promotion.adapter.admin.promotion.converter;

import com.lemnt.promotion.adapter.admin.promotion.req.CombinationActivityCreateReq;
import com.lemnt.promotion.adapter.admin.promotion.req.CombinationActivityPageReq;
import com.lemnt.promotion.adapter.admin.promotion.req.CombinationActivityUpdateReq;
import com.lemnt.promotion.adapter.admin.promotion.req.CombinationProductReq;
import com.lemnt.promotion.adapter.admin.promotion.req.CombinationRecordPageReq;
import com.lemnt.promotion.adapter.admin.promotion.res.CombinationActivityRes;
import com.lemnt.promotion.adapter.admin.promotion.res.CombinationProductRes;
import com.lemnt.promotion.adapter.admin.promotion.res.CombinationRecordRes;
import com.lemnt.promotion.application.promotion.cmd.CombinationActivityCreateCmd;
import com.lemnt.promotion.application.promotion.cmd.CombinationActivityUpdateCmd;
import com.lemnt.promotion.application.promotion.cmd.CombinationProductCmd;
import com.lemnt.promotion.application.promotion.dto.CombinationActivityDTO;
import com.lemnt.promotion.application.promotion.dto.CombinationRecordDTO;
import com.lemnt.promotion.application.promotion.qry.CombinationActivityPageQry;
import com.lemnt.promotion.application.promotion.qry.CombinationRecordPageQry;

import java.util.List;

/**
 * 拼团请求及响应转换。
 */
public final class CombinationConverter {
    private CombinationConverter() {}

    private static List<CombinationProductCmd> products(List<CombinationProductReq> values) {
        return values.stream()
                .map(value -> new CombinationProductCmd(value.skuId(), value.combinationPrice()))
                .toList();
    }

    public static CombinationActivityCreateCmd create(CombinationActivityCreateReq req) {
        return new CombinationActivityCreateCmd(
                req.name(),
                req.spuId(),
                req.totalLimitCount(),
                req.singleLimitCount(),
                req.startTime(),
                req.endTime(),
                req.userSize(),
                req.virtualGroup(),
                req.limitDuration(),
                products(req.products()));
    }

    public static CombinationActivityUpdateCmd update(Long id, CombinationActivityUpdateReq req) {
        return new CombinationActivityUpdateCmd(
                id,
                req.name(),
                req.spuId(),
                req.totalLimitCount(),
                req.singleLimitCount(),
                req.startTime(),
                req.endTime(),
                req.userSize(),
                req.virtualGroup(),
                req.limitDuration(),
                products(req.products()));
    }

    public static CombinationActivityPageQry page(CombinationActivityPageReq req) {
        return new CombinationActivityPageQry(
                req.name(),
                req.status(),
                req.lifecycle(),
                req.spuId(),
                req.pageNum() == null ? 1 : req.pageNum(),
                req.pageSize() == null ? 20 : req.pageSize());
    }

    public static CombinationRecordPageQry recordPage(CombinationRecordPageReq req) {
        return new CombinationRecordPageQry(
                req.userId(),
                req.activityId(),
                req.status(),
                req.headId(),
                req.spuName(),
                req.pageNum() == null ? 1 : req.pageNum(),
                req.pageSize() == null ? 20 : req.pageSize());
    }

    public static CombinationActivityRes activity(CombinationActivityDTO dto) {
        return new CombinationActivityRes(
                dto.id(),
                dto.name(),
                dto.spuId(),
                dto.spuName(),
                dto.picUrl(),
                dto.combinationPrice(),
                dto.totalLimitCount(),
                dto.singleLimitCount(),
                dto.startTime(),
                dto.endTime(),
                dto.userSize(),
                dto.virtualGroup(),
                dto.status(),
                dto.lifecycle(),
                dto.limitDuration(),
                dto.products().stream()
                        .map(
                                item ->
                                        new CombinationProductRes(
                                                item.skuId(), item.combinationPrice()))
                        .toList());
    }

    public static CombinationRecordRes record(CombinationRecordDTO dto) {
        return new CombinationRecordRes(
                dto.id(),
                dto.activityId(),
                dto.combinationPrice(),
                dto.spuId(),
                dto.spuName(),
                dto.picUrl(),
                dto.skuId(),
                dto.count(),
                dto.userId(),
                dto.nickname(),
                dto.avatar(),
                dto.headId(),
                dto.status(),
                dto.orderId(),
                dto.userSize(),
                dto.userCount(),
                dto.virtualGroup(),
                dto.expireTime(),
                dto.startTime(),
                dto.endTime(), dto.refundProgress());
    }
}
