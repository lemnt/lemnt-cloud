package com.lemnt.common.security.exception;

import java.io.Serial;

/**
 * 验证码错误异常类
 *
 * @author wangxx
 */
public class CaptchaException extends RuntimeException {
    @Serial
    private static final long serialVersionUID = 1L;

    public CaptchaException(String msg) {
        super(msg);
    }
}
