package com.lemnt.common.core.utils;

import java.time.Duration;
import java.time.LocalDateTime;

/**
 * 时间工具类
 *
 * @author wangxx
 */
public class DateUtils {

    public static LocalDateTime getNowDate() {
        return LocalDateTime.now();
    }

    public static long betweenMillis(LocalDateTime start, LocalDateTime end) {
        if (start == null || end == null) return 0;
        return Duration.between(start, end).toMillis();
    }
}
