package com.lemnt.common.sensitive.utils;

import org.apache.commons.lang3.StringUtils;

/**
 * 脱敏工具类
 *
 * @author wangxx
 */
public class DesensitizedUtil {
    /**
     * 密码的全部字符都用*代替，比如：******
     *
     * @param password 密码
     * @return 脱敏后的密码
     */
    public static String password(String password) {
        if (StringUtils.isBlank(password)) {
            return StringUtils.EMPTY;
        }
        return StringUtils.repeat('*', password.length());
    }

    /**
     * 车牌中间用*代替，如果是错误的车牌，不处理
     *
     * @param carLicense 完整的车牌号
     * @return 脱敏后的车牌
     */
    public static String carLicense(String carLicense) {
        if (StringUtils.isBlank(carLicense)) {
            return StringUtils.EMPTY;
        }
        // 普通车牌
        if (carLicense.length() == 7) {
            carLicense = hide(carLicense, 6);
        } else if (carLicense.length() == 8) {
            // 新能源车牌
            carLicense = hide(carLicense, 7);
        }
        return carLicense;
    }

    /**
     * 将指定区间的字符替换为*，区间为左闭右开
     *
     * @param value      原始字符串
     * @param endExclude 结束下标（不包含）
     * @return 替换后的字符串
     */
    private static String hide(String value, int endExclude) {
        return value.substring(0, 3)
                + StringUtils.repeat('*', endExclude - 3)
                + value.substring(endExclude);
    }

    /**
     * 手机号脱敏
     *
     * @param phone 完整的手机号
     * @return 脱敏后的手机号
     */
    public static String phone(String phone) {
        if (StringUtils.isBlank(phone)) {
            return StringUtils.EMPTY;
        }
        return phone.replaceAll("(\\d{3})\\d{4}(\\d{4})", "$1****$2");
    }

    /** 管理端固定长度掩码，短号码、非标准号码也不原样暴露。 */
    public static String contact(String value) {
        if (StringUtils.isBlank(value)) return value;
        if (value.length() < 7) return "****";
        return value.substring(0, 2) + "****" + value.substring(value.length() - 3);
    }

    /** 只显示姓名首字。 */
    public static String person(String value) {
        if (StringUtils.isBlank(value)) return value;
        int end = value.offsetByCodePoints(0, 1);
        return end == value.length() ? "**" : value.substring(0, end) + "**";
    }

    /** 邮箱仅展示首字母和域名。 */
    public static String email(String value) {
        if (StringUtils.isBlank(value)) return value;
        int at = value.lastIndexOf('@');
        return at < 2 ? "****" : value.substring(0, 1) + "****" + value.substring(at);
    }

    /** 固定长度，不泄露密钥或详细地址长度。 */
    public static String hidden(String value) {
        return StringUtils.isBlank(value) ? value : "********";
    }
}
