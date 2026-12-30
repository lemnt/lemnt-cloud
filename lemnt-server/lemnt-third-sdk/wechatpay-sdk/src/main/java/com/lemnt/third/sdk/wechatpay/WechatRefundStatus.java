package com.lemnt.third.sdk.wechatpay;

/**
 * 退款状态保留渠道事实：只有 CLOSED 是可重开的终态，ABNORMAL 须继续核对。
 */
public enum WechatRefundStatus {
    SUCCESS,
    PROCESSING,
    CLOSED,
    ABNORMAL,
    /** 兼容旧调用方，不再由渠道状态转换产生。 */
    @Deprecated
    FAILED
}
