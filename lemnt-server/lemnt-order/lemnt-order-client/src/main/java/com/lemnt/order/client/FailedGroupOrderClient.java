package com.lemnt.order.client;

/** 营销私有任务投递。只接受原参团回执及一次租约，不允许指定会员、金额、渠道或售后单号。 */
public interface FailedGroupOrderClient {
    String advance(long recordId, String lease);
}
