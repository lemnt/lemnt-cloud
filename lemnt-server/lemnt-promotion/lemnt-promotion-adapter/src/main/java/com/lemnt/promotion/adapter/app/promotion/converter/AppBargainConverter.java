package com.lemnt.promotion.adapter.app.promotion.converter;

import com.lemnt.promotion.adapter.app.promotion.res.AppBargainActivityRes;
import com.lemnt.promotion.adapter.app.promotion.res.AppBargainDetailRes;
import com.lemnt.promotion.adapter.app.promotion.res.AppBargainHelpRes;
import com.lemnt.promotion.adapter.app.promotion.res.AppBargainRecordRes;
import com.lemnt.promotion.application.promotion.dto.BargainActivityDTO;
import com.lemnt.promotion.application.promotion.dto.BargainDetailDTO;
import com.lemnt.promotion.application.promotion.dto.BargainHelpDTO;
import com.lemnt.promotion.application.promotion.dto.BargainRecordDTO;

/**
 * App 砍价响应转换。
 */
public final class AppBargainConverter {
    private AppBargainConverter() {}

    public static AppBargainActivityRes activity(BargainActivityDTO dto) {
        return new AppBargainActivityRes(
                dto.id(),
                dto.name(),
                dto.spuId(),
                dto.spuName(),
                dto.picUrl(),
                dto.skuPrice(),
                dto.skuId(),
                dto.bargainFirstPrice(),
                dto.bargainMinPrice(),
                dto.stock(),
                dto.totalStock(),
                dto.helpMaxCount(),
                dto.bargainCount(),
                dto.totalLimitCount(),
                dto.startTime(),
                dto.endTime(),
                dto.successCount());
    }

    public static AppBargainRecordRes record(BargainRecordDTO dto) {
        return ownRecord(dto, null);
    }

    public static AppBargainRecordRes ownRecord(BargainRecordDTO dto, Long memberId) {
        return new AppBargainRecordRes(
                dto.id(),
                dto.userId(),
                dto.activityId(),
                dto.spuId(),
                dto.spuName(),
                dto.picUrl(),
                dto.skuId(),
                dto.bargainFirstPrice(),
                dto.bargainPrice(),
                dto.status(),
                dto.endTime(),
                memberId != null && memberId.equals(dto.userId()) ? dto.orderId() : null);
    }

    public static AppBargainHelpRes help(BargainHelpDTO dto) {
        return new AppBargainHelpRes(dto.id(), dto.userId(), dto.reducePrice());
    }

    public static AppBargainDetailRes detail(BargainDetailDTO dto, Long memberId) {
        return new AppBargainDetailRes(
                activity(dto.activity()),
                ownRecord(dto.record(), memberId),
                dto.helps().stream().map(AppBargainConverter::help).toList(),
                dto.helped(),
                memberId != null && memberId.equals(dto.record().userId()));
    }
}
