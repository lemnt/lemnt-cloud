package com.lemnt.member.adapter.app.user.converter;

import com.lemnt.member.adapter.app.user.req.SocialBindReq;
import com.lemnt.member.adapter.app.user.req.SocialUnbindReq;
import com.lemnt.member.adapter.app.user.req.SocialWxaQrcodeReq;
import com.lemnt.member.application.user.cmd.SocialBindCmd;
import com.lemnt.member.application.user.cmd.SocialUnbindCmd;
import com.lemnt.member.application.user.cmd.SocialWxaQrcodeCmd;
import com.lemnt.member.application.user.qry.SocialUserQry;

/**
 * 社交绑定 HTTP 请求到应用命令的转换。
 */
public final class SocialReqConverter {

    private SocialReqConverter() {}

    /**
     * 绑定命令，会员编号只取登录上下文，不接受请求传入。
     */
    public static SocialBindCmd toBindCmd(Long memberId, SocialBindReq req) {
        return new SocialBindCmd(memberId, req.socialType(), req.code());
    }

    public static SocialUnbindCmd toUnbindCmd(Long memberId, SocialUnbindReq req) {
        return new SocialUnbindCmd(memberId, req.socialType());
    }

    public static SocialUserQry toQry(Long memberId, String socialType) {
        return new SocialUserQry(memberId, socialType);
    }

    public static SocialWxaQrcodeCmd toQrcodeCmd(SocialWxaQrcodeReq req) {
        return new SocialWxaQrcodeCmd(req.scene(), req.page());
    }
}
