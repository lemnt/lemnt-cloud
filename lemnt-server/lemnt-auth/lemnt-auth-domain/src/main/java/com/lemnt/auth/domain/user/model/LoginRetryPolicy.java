package com.lemnt.auth.domain.user.model;

/** 后台用户登录失败后的锁定规则。 */
public final class LoginRetryPolicy {
    /** 密码最大错误次数 */
    public static final int MAX_RETRY_COUNT = 5;

    /** 登录失败计数的锁定时间，单位为分钟。 */
    public static final long LOCK_MINUTES = 10;

    private LoginRetryPolicy() {}
}
