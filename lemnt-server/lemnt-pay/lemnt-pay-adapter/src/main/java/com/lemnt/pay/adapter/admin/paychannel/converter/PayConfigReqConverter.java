package com.lemnt.pay.adapter.admin.paychannel.converter;

import com.lemnt.pay.adapter.admin.paychannel.req.PayChannelCreateReq;
import com.lemnt.pay.adapter.admin.paychannel.req.PayChannelPageReq;
import com.lemnt.pay.adapter.admin.paychannel.req.PayChannelUpdateReq;
import com.lemnt.pay.application.payment.cmd.PayChannelCreateCmd;
import com.lemnt.pay.application.payment.cmd.PayChannelUpdateCmd;
import com.lemnt.pay.application.payment.qry.PayChannelPageQry;

/**
 * 支付渠道配置请求转换。
 */
public final class PayConfigReqConverter {
    private PayConfigReqConverter() {}

    public static PayChannelCreateCmd payChannelCreate(PayChannelCreateReq req) {
        return new PayChannelCreateCmd(
                req.alias(), req.iconUrl(), req.customFields(), req.orderNotifyUrl(), req.refundNotifyUrl(), req.code(), req.status(), req.feeRate(), req.remark(), req.config());
    }

    public static PayChannelUpdateCmd payChannelUpdate(Long id, PayChannelUpdateReq req) {
        return new PayChannelUpdateCmd(id, req.alias(), req.iconUrl(), req.customFields(), req.orderNotifyUrl(), req.refundNotifyUrl(), req.status(), req.feeRate(), req.remark(), req.config());
    }

    public static PayChannelPageQry payChannelPage(PayChannelPageReq req) {
        return new PayChannelPageQry(
                req.code(),
                req.status(),
                req.pageNum() == null ? 1 : req.pageNum(),
                req.pageSize() == null ? 20 : req.pageSize());
    }
}
