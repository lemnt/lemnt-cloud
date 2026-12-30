package com.lemnt.promotion.adapter.admin.promotion.converter;

import com.lemnt.promotion.adapter.admin.promotion.req.PointActivityCreateReq;
import com.lemnt.promotion.adapter.admin.promotion.req.PointActivityPageReq;
import com.lemnt.promotion.adapter.admin.promotion.req.PointActivityUpdateReq;
import com.lemnt.promotion.adapter.admin.promotion.req.PointProductReq;
import com.lemnt.promotion.adapter.admin.promotion.res.PointActivityRes;
import com.lemnt.promotion.adapter.admin.promotion.res.PointProductRes;
import com.lemnt.promotion.application.promotion.cmd.PointActivityCreateCmd;
import com.lemnt.promotion.application.promotion.cmd.PointActivityUpdateCmd;
import com.lemnt.promotion.application.promotion.cmd.PointProductCmd;
import com.lemnt.promotion.application.promotion.dto.PointActivityDTO;
import com.lemnt.promotion.application.promotion.qry.PointActivityPageQry;

import java.util.List;

/**
 * 积分商城请求及响应转换。
 */
public final class PointConverter {
    private PointConverter() {}

    private static List<PointProductCmd> products(List<PointProductReq> values) {
        return values.stream()
                .map(
                        value ->
                                new PointProductCmd(
                                        value.skuId(),
                                        value.exchangeCount(),
                                        value.point(),
                                        value.price(),
                                        value.stock(), value.expectedStock()))
                .toList();
    }

    public static PointActivityCreateCmd create(PointActivityCreateReq req) {
        return new PointActivityCreateCmd(
                req.spuId(), req.remark(), req.sort(), products(req.products()));
    }

    public static PointActivityUpdateCmd update(Long id, PointActivityUpdateReq req) {
        return new PointActivityUpdateCmd(
                id, req.spuId(), req.remark(), req.sort(), products(req.products()));
    }

    public static PointActivityPageQry page(PointActivityPageReq req) {
        return new PointActivityPageQry(
                req.status(),
                req.pageNum() == null ? 1 : req.pageNum(),
                req.pageSize() == null ? 20 : req.pageSize());
    }

    public static PointActivityRes activity(PointActivityDTO dto) {
        return new PointActivityRes(
                dto.id(),
                dto.spuId(),
                dto.spuName(),
                dto.picUrl(),
                dto.status(),
                dto.remark(),
                dto.sort(),
                dto.stock(),
                dto.totalStock(),
                dto.point(),
                dto.price(),
                dto.marketPrice(),
                dto.products().stream()
                        .map(
                                item ->
                                        new PointProductRes(
                                                item.id(),
                                                item.skuId(),
                                                item.spuId(),
                                                item.exchangeCount(),
                                                item.point(),
                                                item.price(),
                                                item.stock()))
                        .toList());
    }
}
