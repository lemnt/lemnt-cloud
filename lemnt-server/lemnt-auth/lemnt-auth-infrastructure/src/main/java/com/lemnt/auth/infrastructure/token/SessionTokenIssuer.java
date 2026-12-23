package com.lemnt.auth.infrastructure.token;

import com.lemnt.common.core.utils.StringUtils;
import com.lemnt.common.security.constant.SecurityConstants;
import com.lemnt.common.security.model.SecurityUser;
import com.lemnt.common.security.service.TokenService;
import com.lemnt.common.security.utils.JwtUtils;
import com.lemnt.common.snowflake.utils.SnowflakeUtils;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

import java.util.HashMap;
import java.util.Map;

/** 认证中心共享的后台和会员会话签发组件。 */
@Component
@RequiredArgsConstructor
public class SessionTokenIssuer {
    private final TokenService tokenService;
    private final SnowflakeUtils snowflakeUtils;
    private final JwtUtils jwtUtils;

    /** 为认证通过的用户分配会话 ID，写入 Redis 会话后签发访问令牌。 */
    public String issue(SecurityUser securityUser, String clientIp) {
        if (securityUser.getUserType() == null) {
            securityUser.setUserType(SecurityConstants.ADMIN_USER_TYPE);
        }
        String token = snowflakeUtils.generateStr();
        Long userId = securityUser.getDetail().getUserId();
        String userName = securityUser.getDetail().getUserName();
        securityUser.setToken(token);
        securityUser.setUserId(userId);
        securityUser.setUsername(userName);
        securityUser.setIpaddr(StringUtils.isBlank(clientIp) ? "unknown" : clientIp);
        tokenService.refreshToken(securityUser);

        Map<String, Object> claimsMap = new HashMap<>();
        claimsMap.put(SecurityConstants.USER_KEY, token);
        claimsMap.put(SecurityConstants.USER_TYPE, securityUser.getUserType());
        claimsMap.put(SecurityConstants.DETAILS_USER_ID, userId);
        claimsMap.put(SecurityConstants.DETAILS_USERNAME, userName);
        claimsMap.put(SecurityConstants.ROLE_KEY, String.join(",", securityUser.getRoles()));

        return jwtUtils.createToken(claimsMap);
    }
}
