package com.lemnt.common.core.constant;

/**
 * 用户常量信息
 *
 * @author wangxx
 */
public class UserConstants {
    /**
     * 平台内系统用户的唯一标志
     */
    public static final String SYS_USER = "SYS_USER";

    /**
     * 正常状态
     */
    public static final String NORMAL = "1";

    /**
     * 异常状态
     */
    public static final String EXCEPTION = "2";

    /**
     * 用户封禁状态
     */
    public static final String USER_DISABLE = "2";

    /**
     * 角色正常状态
     */
    public static final String ROLE_NORMAL = "1";

    /**
     * 角色封禁状态
     */
    public static final String ROLE_DISABLE = "2";

    /**
     * 字典正常状态
     */
    public static final String DICT_NORMAL = "1";

    /**
     * 是否为系统默认（是）
     */
    public static final String YES = "Y";

    /**
     * 校验是否唯一的返回标识
     */
    public static final boolean UNIQUE = true;

    public static final boolean NOT_UNIQUE = false;

    /**
     * 用户名长度限制
     */
    public static final int USERNAME_MIN_LENGTH = 2;

    public static final int USERNAME_MAX_LENGTH = 20;

    /**
     * 密码长度限制
     */
    public static final int PASSWORD_MIN_LENGTH = 5;

    public static final int PASSWORD_MAX_LENGTH = 20;
}
