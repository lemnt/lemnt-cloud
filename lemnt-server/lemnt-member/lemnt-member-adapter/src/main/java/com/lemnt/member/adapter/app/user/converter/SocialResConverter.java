package com.lemnt.member.adapter.app.user.converter;

import com.lemnt.member.adapter.app.user.res.SocialUserRes;
import com.lemnt.member.application.user.dto.SocialUserDTO;

/**
 * 社交绑定应用输出到 HTTP 响应的转换。
 */
public final class SocialResConverter {

    private SocialResConverter() {}

    /**
     * 未绑定时返回 null，由前端按空态处理。
     */
    public static SocialUserRes toRes(SocialUserDTO dto) {
        return dto == null
                ? null
                : new SocialUserRes(
                        dto.memberId(),
                        dto.socialType(),
                        dto.openId(),
                        dto.nickname(),
                        dto.avatar());
    }
}
