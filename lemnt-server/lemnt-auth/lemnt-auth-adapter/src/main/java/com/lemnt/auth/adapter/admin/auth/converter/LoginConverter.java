package com.lemnt.auth.adapter.admin.auth.converter;

import com.lemnt.auth.adapter.admin.auth.req.LoginReq;
import com.lemnt.auth.adapter.admin.auth.res.LoginRes;
import com.lemnt.auth.application.auth.cmd.LoginCmd;
import com.lemnt.auth.domain.user.entity.TokenResult;
import com.lemnt.common.adapter.utils.ServletUtils;

/**
 * 授权对象组装器
 *
 * @author wangxx
 */
public class LoginConverter {

    /** 客户端IP属于 HTTP 边界信息，在 Adapter 转换时写入命令。 */
    public static LoginCmd toCmd(LoginReq item) {
        if (item == null) {
            return null;
        }
        return new LoginCmd(item.username(), item.password(), ServletUtils.getIpAddr());
    }

    public static LoginRes toRes(TokenResult item) {
        if (item == null) {
            return null;
        }
        return new LoginRes(item.accessToken(), item.expiresIn());
    }
}
